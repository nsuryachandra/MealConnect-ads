// MealConnect - HTTP layer (cpp-httplib).
// This file wires the React frontend to the C++ business logic:
// sessions, JSON serialization, image uploads and the REST endpoints.
#include "httplib.h"
#include "json.hpp"
#include "mealconnect.h"
#include "database.h"
#include <sodium.h>
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <map>
#include <mutex>
#include <set>
#include <unordered_set>

using json = nlohmann::json;
using namespace std;

static AppState gState;
static mutex gMutex;
static string gUploadDir = "uploads";
static string gDistDir = "";

// ---------- basic helpers ----------

static void sendJson(httplib::Response& res, json body, int status = 200) {
    if (!body.contains("ok")) body["ok"] = true;
    res.status = status;
    res.set_content(body.dump(), "application/json; charset=utf-8");
}

static void sendError(httplib::Response& res, int status, const string& message) {
    sendJson(res, json{{"ok", false}, {"error", message}}, status);
}

static bool parseJsonBody(const httplib::Request& req, httplib::Response& res, json& out) {
    try {
        out = json::parse(req.body);
    } catch (...) {
        sendError(res, 400, "The request could not be read.");
        return false;
    }
    if (!out.is_object()) {
        sendError(res, 400, "The request could not be read.");
        return false;
    }
    return true;
}

static string jsStr(const json& j, const string& key, const string& def = "") {
    auto it = j.find(key);
    if (it == j.end() || !it->is_string()) return def;
    return it->get<string>();
}

static long long jsLL(const json& j, const string& key, long long def = 0) {
    auto it = j.find(key);
    if (it == j.end() || !it->is_number()) return def;
    return it->get<long long>();
}

static string formText(const httplib::Request& req, const string& key) {
    auto range = req.files.equal_range(key);
    for (auto it = range.first; it != range.second; ++it) {
        if (it->second.filename.empty()) return it->second.content;
    }
    return "";
}

static long long formLong(const httplib::Request& req, const string& key, long long def = 0) {
    string v = formText(req, key);
    if (v.empty()) return def;
    try {
        size_t used = 0;
        long long value = stoll(v, &used);
        return used == v.size() ? value : def;
    } catch (...) {
        return def;
    }
}

static long long queryLong(const httplib::Request& req, const string& key, long long def = 0) {
    string v = req.get_param_value(key);
    if (v.empty()) return def;
    try {
        size_t used = 0;
        long long value = stoll(v, &used);
        return used == v.size() ? value : def;
    } catch (...) {
        return def;
    }
}

static string trimCopy(const string& v) {
    size_t a = v.find_first_not_of(" \t\r\n");
    if (a == string::npos) return "";
    size_t b = v.find_last_not_of(" \t\r\n");
    return v.substr(a, b - a + 1);
}

static string toLower(string v) {
    transform(v.begin(), v.end(), v.begin(), [](unsigned char c) { return (char)tolower(c); });
    return v;
}

static int parseReference(const string& prefix, const string& value) {
    if (value.rfind(prefix, 0) != 0) return -1;
    string digits = value.substr(prefix.size());
    if (digits.empty() || digits.size() > 9) return -1;
    for (char c : digits)
        if (!isdigit((unsigned char)c)) return -1;
    try {
        return stoi(digits);
    } catch (...) {
        return -1;
    }
}

static string envStr(const char* name, const string& def) {
    const char* val = getenv(name);
    return (val && *val) ? string(val) : def;
}

static int envPort(const char* name, int def) {
    const char* val = getenv(name);
    if (!val || !*val) return def;
    try {
        int p = stoi(val);
        return (p > 0 && p <= 65535) ? p : def;
    } catch (...) {
        return def;
    }
}

static bool isHttpsRequest(const httplib::Request& req) {
    return toLower(req.get_header_value("X-Forwarded-Proto")) == "https";
}

static string sessionToken(const httplib::Request& req) {
    string cookies = req.get_header_value("Cookie");
    size_t pos = cookies.find("mc_session=");
    if (pos == string::npos) return "";
    size_t start = pos + 11;
    size_t end = cookies.find(';', start);
    string token = cookies.substr(start, end == string::npos ? string::npos : end - start);
    if (token.size() > 128) return "";
    return token;
}

static bool startSession(int userId, const httplib::Request& req, httplib::Response& res) {
    unsigned char raw[32];
    randombytes_buf(raw, sizeof raw);
    char hex[65];
    sodium_bin2hex(hex, sizeof hex, raw, sizeof raw);
    string token(hex);
    long long expires = nowUnix() + 7LL * 24 * 3600;
    if (!dbCreateSession(gState.db, token, userId, expires)) return false;
    string cookie = "mc_session=" + token + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800";
    if (isHttpsRequest(req)) cookie += "; Secure";
    res.set_header("Set-Cookie", cookie);
    return true;
}

static User* requireAuth(const httplib::Request& req, httplib::Response& res,
                         const string& role = "") {
    int userId = dbSessionUser(gState.db, sessionToken(req));
    if (userId < 0) {
        sendError(res, 401, "Please log in to continue.");
        return nullptr;
    }
    User* u = findUserById(gState, userId);
    if (!u) {
        sendError(res, 401, "Your session is no longer valid. Please log in again.");
        return nullptr;
    }
    if (!role.empty() && u->role != role) {
        sendError(res, 403, "You do not have access to this area.");
        return nullptr;
    }
    return u;
}

// ---------- JSON serializers ----------

static json userJson(const User& u) {
    json j;
    j["id"] = u.id;
    j["role"] = u.role;
    j["orgName"] = u.orgName;
    j["providerType"] = u.providerType;
    j["contactPerson"] = u.contactPerson;
    j["email"] = u.email;
    j["phone"] = u.phone;
    j["address"] = u.address;
    j["createdAt"] = u.createdAt;
    return j;
}

static json donationJson(const Donation& d) {
    json j;
    j["id"] = d.id;
    j["reference"] = donRef(d.id);
    j["providerId"] = d.providerId;
    auto pit = gState.users.find(d.providerId);
    j["providerName"] = pit != gState.users.end() ? pit->second.orgName : "";
    j["providerType"] = pit != gState.users.end() ? pit->second.providerType : "";
    j["providerContact"] = pit != gState.users.end() ? pit->second.contactPerson : "";
    j["providerPhone"] = pit != gState.users.end() ? pit->second.phone : "";
    j["foodName"] = d.foodName;
    j["category"] = d.category;
    j["totalQty"] = d.totalQty;
    j["availableQty"] = d.availableQty;
    j["reservedQty"] = d.reservedQty;
    j["completedQty"] = d.completedQty;
    j["expiredQty"] = d.expiredQty;
    j["cancelledQty"] = d.cancelledQty;
    j["prepAt"] = d.prepAt;
    j["deadlineAt"] = d.deadlineAt;
    j["pickupAddress"] = d.pickupAddress;
    j["imagePath"] = d.imagePath;
    j["description"] = d.description;
    j["storage"] = d.storage;
    j["dietary"] = d.dietary;
    j["allergens"] = d.allergens;
    j["pickupNotes"] = d.pickupNotes;
    j["status"] = d.status;
    j["displayStatus"] = donationDisplayStatus(d);
    j["createdAt"] = d.createdAt;
    return j;
}

static json requestJson(const Request& r) {
    json j;
    j["id"] = r.id;
    j["reference"] = reqRef(r.id);
    j["ngoId"] = r.ngoId;
    j["donationId"] = r.donationId;
    j["requestedQty"] = r.requestedQty;
    j["acceptedQty"] = r.acceptedQty;
    j["unfulfilledQty"] = max(0, r.requestedQty - r.acceptedQty);
    j["urgency"] = r.urgency;
    j["urgencyReason"] = r.urgencyReason;
    j["collectionPref"] = r.collectionPref;
    j["notes"] = r.notes;
    j["status"] = r.status;
    j["rejectionReason"] = r.rejectionReason;
    j["createdAt"] = r.createdAt;
    j["updatedAt"] = r.updatedAt;

    auto nit = gState.users.find(r.ngoId);
    j["ngoName"] = nit != gState.users.end() ? nit->second.orgName : "";
    j["ngoContact"] = nit != gState.users.end() ? nit->second.contactPerson : "";
    j["ngoPhone"] = nit != gState.users.end() ? nit->second.phone : "";
    j["ngoEmail"] = nit != gState.users.end() ? nit->second.email : "";

    auto dit = gState.donations.find(r.donationId);
    if (dit != gState.donations.end()) {
        const Donation& d = dit->second;
        j["foodName"] = d.foodName;
        j["category"] = d.category;
        j["imagePath"] = d.imagePath;
        j["donationReference"] = donRef(d.id);
        j["pickupAddress"] = d.pickupAddress;
        j["deadlineAt"] = d.deadlineAt;
        j["providerId"] = d.providerId;
        j["availableQty"] = d.availableQty;
        auto pit = gState.users.find(d.providerId);
        j["providerName"] = pit != gState.users.end() ? pit->second.orgName : "";
        j["providerPhone"] = pit != gState.users.end() ? pit->second.phone : "";
        j["providerContact"] = pit != gState.users.end() ? pit->second.contactPerson : "";
    } else {
        j["foodName"] = "";
        j["category"] = "";
        j["imagePath"] = "";
        j["donationReference"] = "";
        j["pickupAddress"] = "";
        j["deadlineAt"] = 0;
        j["providerId"] = 0;
        j["availableQty"] = 0;
        j["providerName"] = "";
        j["providerPhone"] = "";
        j["providerContact"] = "";
    }

    j["collectionId"] = 0;
    j["collectionReference"] = "";
    j["collectionStatus"] = "";
    for (auto& pair : gState.collections) {
        if (pair.second.requestId == r.id) {
            j["collectionId"] = pair.second.id;
            j["collectionReference"] = colRef(pair.second.id);
            j["collectionStatus"] = pair.second.status;
            break;
        }
    }
    return j;
}

static json collectionJson(const Collection& c, bool isNext = false, int position = 0) {
    json j;
    j["id"] = c.id;
    j["reference"] = colRef(c.id);
    j["requestId"] = c.requestId;
    j["requestReference"] = reqRef(c.requestId);
    j["donationId"] = c.donationId;
    j["donationReference"] = donRef(c.donationId);
    j["quantity"] = c.qty;
    j["status"] = c.status;
    j["cancelReason"] = c.cancelReason;
    j["createdAt"] = c.createdAt;
    j["updatedAt"] = c.updatedAt;
    j["completedAt"] = c.completedAt;
    j["isNext"] = isNext;
    j["position"] = position;

    auto rit = gState.requests.find(c.requestId);
    if (rit != gState.requests.end()) {
        const Request& r = rit->second;
        auto nit = gState.users.find(r.ngoId);
        j["ngoId"] = r.ngoId;
        j["ngoName"] = nit != gState.users.end() ? nit->second.orgName : "";
        j["ngoContact"] = nit != gState.users.end() ? nit->second.contactPerson : "";
        j["ngoPhone"] = nit != gState.users.end() ? nit->second.phone : "";
        j["ngoEmail"] = nit != gState.users.end() ? nit->second.email : "";
        j["collectionPref"] = r.collectionPref;
        j["notes"] = r.notes;
        j["urgency"] = r.urgency;
    }
    auto dit = gState.donations.find(c.donationId);
    if (dit != gState.donations.end()) {
        const Donation& d = dit->second;
        j["foodName"] = d.foodName;
        j["category"] = d.category;
        j["imagePath"] = d.imagePath;
        j["pickupAddress"] = d.pickupAddress;
        j["deadlineAt"] = d.deadlineAt;
        j["pickupNotes"] = d.pickupNotes;
    }
    auto pit = gState.users.find(c.providerId);
    if (pit != gState.users.end()) {
        j["providerId"] = c.providerId;
        j["providerName"] = pit->second.orgName;
        j["providerContact"] = pit->second.contactPerson;
        j["providerPhone"] = pit->second.phone;
        j["providerEmail"] = pit->second.email;
        j["providerType"] = pit->second.providerType;
    }
    return j;
}

static json historyJson(const HistoryNode* node) {
    json j;
    j["collectionId"] = node->collectionId;
    j["reference"] = node->reference;
    j["donationId"] = node->donationId;
    j["foodName"] = node->foodName;
    j["category"] = "";
    j["providerId"] = node->providerId;
    j["providerName"] = node->providerName;
    j["ngoId"] = node->ngoId;
    j["ngoName"] = node->ngoName;
    j["quantity"] = node->quantity;
    j["completedAt"] = node->completedAt;
    auto dit = gState.donations.find(node->donationId);
    if (dit != gState.donations.end()) j["category"] = dit->second.category;
    return j;
}

static long long weekStartOf(long long ts) {
    const long long week = 604800;
    const long long mondayOffset = 345600;  // 1970-01-01 was a Thursday
    long long shifted = ts - mondayOffset;
    if (shifted < 0) shifted = 0;
    return ts - (shifted % week);
}

static bool isProviderRequest(const Request& r, int providerId) {
    auto dit = gState.donations.find(r.donationId);
    return dit != gState.donations.end() && dit->second.providerId == providerId;
}

// ---------- marketplace filters ----------

struct MarketFilters {
    string category;
    string locality;
    string dietary;
    string q;
    int minQty = 0;
    long long deadlineBefore = 0;
};

static bool marketplaceMatches(const Donation& d, const MarketFilters& f) {
    if (!donationRequestable(d)) return false;
    if (!f.category.empty() && d.category != f.category) return false;
    if (f.minQty > 0 && d.availableQty < f.minQty) return false;
    if (!f.locality.empty() &&
        toLower(d.pickupAddress).find(toLower(f.locality)) == string::npos) return false;
    if (!f.dietary.empty() &&
        toLower(d.dietary).find(toLower(f.dietary)) == string::npos) return false;
    if (f.deadlineBefore > 0 && d.deadlineAt > f.deadlineBefore) return false;
    if (!f.q.empty()) {
        string providerName = "";
        auto pit = gState.users.find(d.providerId);
        if (pit != gState.users.end()) providerName = pit->second.orgName;
        string hay = toLower(d.foodName + " " + providerName);
        if (hay.find(toLower(f.q)) == string::npos) return false;
    }
    return true;
}

// ---------- uploads ----------

static bool saveUpload(const string& data, string& outPath, string& err) {
    if (data.size() > 5 * 1024 * 1024) return (err = "The image must be 5 MB or smaller."), false;
    if (data.size() < 12) return (err = "The image file is not valid."), false;
    string ext;
    const unsigned char* b = (const unsigned char*)data.data();
    if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) {
        ext = ".jpg";
    } else if (b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
        ext = ".png";
    } else if (data.rfind("RIFF", 0) == 0 && data.substr(8, 4) == "WEBP") {
        ext = ".webp";
    } else {
        return (err = "Please upload a JPEG, PNG or WebP image."), false;
    }
    unsigned char raw[16];
    randombytes_buf(raw, sizeof raw);
    char hex[33];
    sodium_bin2hex(hex, sizeof hex, raw, sizeof raw);
    string name = string(hex) + ext;
    string full = gUploadDir + "/" + name;
    ofstream f(full, ios::binary);
    if (!f) return (err = "Could not save the image."), false;
    f.write(data.data(), (streamsize)data.size());
    f.close();
    outPath = "/uploads/" + name;
    return true;
}

static const char* mimeForExt(const string& ext) {
    if (ext == "jpg" || ext == "jpeg") return "image/jpeg";
    if (ext == "png") return "image/png";
    if (ext == "webp") return "image/webp";
    return "application/octet-stream";
}

// =====================================================================
//  AUTH
// =====================================================================

static void registerRoutes(httplib::Server& svr) {
    svr.Post("/api/v1/auth/register", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);

        User u;
        u.role = jsStr(body, "role");
        u.orgName = jsStr(body, "orgName");
        u.providerType = jsStr(body, "providerType");
        u.contactPerson = jsStr(body, "contactPerson");
        u.email = jsStr(body, "email");
        u.phone = jsStr(body, "phone");
        u.address = jsStr(body, "address");
        string password = jsStr(body, "password");
        string err;
        if (!registerUser(gState, u, password, err)) {
            sendError(res, err.find("already exists") != string::npos ? 409 : 400, err);
            return;
        }
        if (!startSession(u.id, req, res)) {
            sendError(res, 500, "The account was created but the session could not start.");
            return;
        }
        sendJson(res, json{{"user", userJson(u)}}, 201);
    });

    svr.Post("/api/v1/auth/login", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        dbPurgeExpiredSessions(gState.db);
        User* u = authenticateUser(gState, jsStr(body, "email"), jsStr(body, "password"));
        if (!u) {
            sendError(res, 401, "Incorrect email or password.");
            return;
        }
        if (!startSession(u->id, req, res)) {
            sendError(res, 500, "Could not start a session.");
            return;
        }
        sendJson(res, json{{"user", userJson(*u)}});
    });

    svr.Post("/api/v1/auth/logout", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        string token = sessionToken(req);
        if (!token.empty()) dbDeleteSession(gState.db, token);
        string cookie = "mc_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
        if (isHttpsRequest(req)) cookie += "; Secure";
        res.set_header("Set-Cookie", cookie);
        sendJson(res, json::object());
    });

    svr.Get("/api/v1/auth/me", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        int userId = dbSessionUser(gState.db, sessionToken(req));
        User* u = userId >= 0 ? findUserById(gState, userId) : nullptr;
        if (!u) {
            sendJson(res, json{{"user", nullptr}});
            return;
        }
        sendJson(res, json{{"user", userJson(*u)}});
    });

    // ---------- account ----------

    svr.Get("/api/v1/account", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* u = requireAuth(req, res);
        if (!u) return;
        sendJson(res, json{{"user", userJson(*u)}});
    });

    svr.Put("/api/v1/account", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        User updated = *me;
        if (body.contains("orgName")) updated.orgName = jsStr(body, "orgName");
        if (body.contains("contactPerson")) updated.contactPerson = jsStr(body, "contactPerson");
        if (body.contains("email")) updated.email = jsStr(body, "email");
        if (body.contains("phone")) updated.phone = jsStr(body, "phone");
        if (body.contains("address")) updated.address = jsStr(body, "address");
        if (body.contains("providerType")) updated.providerType = jsStr(body, "providerType");
        string err;
        if (!updateUserProfile(gState, me->id, updated, err)) {
            sendError(res, 400, err);
            return;
        }
        sendJson(res, json{{"user", userJson(gState.users[me->id])}});
    });

    svr.Post("/api/v1/account/change-password", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        string err;
        if (!changePassword(gState, me->id, jsStr(body, "currentPassword"),
                            jsStr(body, "newPassword"), err)) {
            sendError(res, 400, err);
            return;
        }
        sendJson(res, json{{"message", "Your password has been updated."}});
    });
}

// =====================================================================
//  DONATIONS
// =====================================================================

static void registerDonationRoutes(httplib::Server& svr) {
    svr.Get("/api/v1/donations", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        refreshExpirations(gState);

        unordered_map<int, int> pendingCounts;
        for (auto& pair : gState.requests)
            if (pair.second.status == "pending") pendingCounts[pair.second.donationId]++;

        vector<const Donation*> list;
        string q = trimCopy(req.get_param_value("q"));
        if (!q.empty() && q.rfind("DON-", 0) == 0) {
            int id = parseReference("DON-", q);
            auto it = gState.donations.find(id);
            if (it != gState.donations.end() && it->second.providerId == me->id)
                list.push_back(&it->second);
        } else {
            string needle = toLower(q);
            for (auto& pair : gState.donations) {
                const Donation& d = pair.second;
                if (d.providerId != me->id) continue;
                if (!needle.empty() && toLower(d.foodName).find(needle) == string::npos) continue;
                list.push_back(&d);
            }
            sort(list.begin(), list.end(), [](const Donation* a, const Donation* b) {
                return a->createdAt > b->createdAt;
            });
        }

        json items = json::array();
        for (const Donation* d : list) {
            json j = donationJson(*d);
            j["pendingRequestCount"] = pendingCounts[d->id];
            items.push_back(j);
        }
        sendJson(res, json{{"donations", items}});
    });

    svr.Post("/api/v1/donations", [](const httplib::Request& req, httplib::Response& res) {
        if (!req.is_multipart_form_data()) {
            sendError(res, 400, "Publish the donation as a form submission.");
            return;
        }
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;

        Donation d;
        d.providerId = me->id;
        d.foodName = formText(req, "foodName");
        d.category = formText(req, "category");
        d.totalQty = (int)formLong(req, "totalQty");
        d.prepAt = formLong(req, "prepAt");
        d.deadlineAt = formLong(req, "deadlineAt");
        d.pickupAddress = formText(req, "pickupAddress");
        d.description = formText(req, "description");
        d.storage = formText(req, "storage");
        d.dietary = formText(req, "dietary");
        d.allergens = formText(req, "allergens");
        d.pickupNotes = formText(req, "pickupNotes");

        string savedPath;
        if (req.has_file("image")) {
            auto range = req.files.equal_range("image");
            for (auto it = range.first; it != range.second; ++it) {
                if (!it->second.filename.empty() && !it->second.content.empty()) {
                    string err;
                    if (!saveUpload(it->second.content, savedPath, err)) {
                        sendError(res, 400, err);
                        return;
                    }
                    d.imagePath = savedPath;
                    break;
                }
            }
        }

        string err;
        if (!createDonation(gState, d, err)) {
            if (!savedPath.empty()) {
                string filename = savedPath.substr(savedPath.find_last_of('/') + 1);
                filesystem::remove(gUploadDir + "/" + filename);
            }
            sendError(res, 400, err);
            return;
        }
        sendJson(res, json{{"donation", donationJson(d)}}, 201);
    });

    svr.Get(R"(/api/v1/donations/(\d+))", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);
        int id = stoi(req.matches[1].str());
        auto it = gState.donations.find(id);
        if (it == gState.donations.end()) {
            sendError(res, 404, "Food listing not found.");
            return;
        }
        sendJson(res, json{{"donation", donationJson(it->second)}});
    });

    svr.Put(R"(/api/v1/donations/(\d+))", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        auto it = gState.donations.find(id);
        if (it == gState.donations.end() || it->second.providerId != me->id) {
            sendError(res, 404, "Donation not found.");
            return;
        }
        Donation current = it->second;
        Donation patch = current;
        if (body.contains("foodName")) patch.foodName = jsStr(body, "foodName");
        if (body.contains("category")) patch.category = jsStr(body, "category");
        if (body.contains("description")) patch.description = jsStr(body, "description");
        if (body.contains("storage")) patch.storage = jsStr(body, "storage");
        if (body.contains("dietary")) patch.dietary = jsStr(body, "dietary");
        if (body.contains("allergens")) patch.allergens = jsStr(body, "allergens");
        if (body.contains("pickupNotes")) patch.pickupNotes = jsStr(body, "pickupNotes");
        if (body.contains("deadlineAt")) patch.deadlineAt = jsLL(body, "deadlineAt", current.deadlineAt);
        if (body.contains("totalQty")) patch.totalQty = (int)jsLL(body, "totalQty", current.totalQty);
        string err;
        if (!updateDonation(gState, id, me->id, patch, err)) {
            sendError(res, 400, err);
            return;
        }
        sendJson(res, json{{"donation", donationJson(gState.donations[id])}});
    });

    svr.Post(R"(/api/v1/donations/(\d+)/cancel)", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        string err;
        if (!cancelDonation(gState, id, me->id, err)) {
            sendError(res, 400, err);
            return;
        }
        sendJson(res, json{{"donation", donationJson(gState.donations[id])}});
    });

    svr.Get("/api/v1/marketplace", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        if (!requireAuth(req, res)) return;
        refreshExpirations(gState);

        MarketFilters f;
        f.category = req.get_param_value("category");
        f.locality = req.get_param_value("locality");
        f.dietary = req.get_param_value("dietary");
        f.q = req.get_param_value("q");
        f.minQty = (int)queryLong(req, "minQty");
        f.deadlineBefore = queryLong(req, "deadlineBefore");
        string sortMode = req.get_param_value("sort");
        if (sortMode.empty()) sortMode = "expiring";

        vector<const Donation*> list;
        if (sortMode == "expiring") {
            vector<int> ids = donationsByDeadline(gState);   // actual min-heap order
            for (int id : ids) {
                auto it = gState.donations.find(id);
                if (it != gState.donations.end() && marketplaceMatches(it->second, f))
                    list.push_back(&it->second);
            }
        } else {
            for (auto& pair : gState.donations)
                if (marketplaceMatches(pair.second, f)) list.push_back(&pair.second);
            if (sortMode == "recent") {
                sort(list.begin(), list.end(), [](const Donation* a, const Donation* b) {
                    return a->createdAt > b->createdAt;
                });
            } else if (sortMode == "portions") {
                sort(list.begin(), list.end(), [](const Donation* a, const Donation* b) {
                    return a->availableQty > b->availableQty;
                });
            }
        }
        if (list.size() > 100) list.resize(100);

        json items = json::array();
        for (const Donation* d : list) items.push_back(donationJson(*d));
        sendJson(res, json{{"donations", items}, {"count", items.size()}});
    });

    svr.Get("/api/v1/marketplace/recommended", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        if (!requireAuth(req, res)) return;
        refreshExpirations(gState);

        MarketFilters f;
        f.category = req.get_param_value("category");
        f.locality = req.get_param_value("locality");
        f.minQty = (int)queryLong(req, "portions");
        f.deadlineBefore = queryLong(req, "deadlineBefore");

        json items = json::array();
        vector<int> ids = donationsByDeadline(gState);       // min-heap: earliest first
        for (int id : ids) {
            if ((int)items.size() >= 8) break;
            auto it = gState.donations.find(id);
            if (it != gState.donations.end() && marketplaceMatches(it->second, f))
                items.push_back(donationJson(it->second));
        }
        sendJson(res, json{{"donations", items}});
    });

    // ---------- public stats (used by the landing page) ----------

    svr.Get("/api/v1/stats", [](const httplib::Request& req, httplib::Response& res) {
        (void)req;
        lock_guard<mutex> lock(gMutex);
        refreshExpirations(gState);

        long long completedPortions = 0;
        long long completedCollections = 0;
        for (const HistoryNode* node = gState.historyHead; node; node = node->next) {
            completedPortions += node->quantity;
            completedCollections++;
        }
        int providers = 0, ngos = 0, activeListings = 0;
        for (auto& pair : gState.users) {
            if (pair.second.role == "provider") providers++;
            if (pair.second.role == "ngo") ngos++;
        }
        for (auto& pair : gState.donations)
            if (donationRequestable(pair.second)) activeListings++;

        sendJson(res, json{{"stats", json{
            {"completedPortions", completedPortions},
            {"completedCollections", completedCollections},
            {"providers", providers},
            {"ngos", ngos},
            {"activeListings", activeListings}
        }}});
    });

    svr.Get("/api/v1/health", [](const httplib::Request& req, httplib::Response& res) {
        (void)req;
        sendJson(res, json{{"service", "MealConnect"}, {"time", nowUnix()}});
    });
}

// =====================================================================
//  REQUESTS
// =====================================================================

static void registerRequestRoutes(httplib::Server& svr) {
    svr.Post("/api/v1/requests", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "ngo");
        if (!me) return;

        Request r;
        r.ngoId = me->id;
        r.donationId = (int)jsLL(body, "donationId");
        r.requestedQty = (int)jsLL(body, "requestedQty");
        r.urgency = jsStr(body, "urgency", "normal");
        r.urgencyReason = jsStr(body, "urgencyReason");
        r.collectionPref = jsStr(body, "collectionPref");
        r.notes = jsStr(body, "notes");

        string err;
        if (!createRequest(gState, r, err)) {
            sendError(res, err.find("already have") != string::npos ? 409 : 400, err);
            return;
        }
        sendJson(res, json{{"request", requestJson(r)}}, 201);
    });

    svr.Get("/api/v1/requests", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);

        string status = req.get_param_value("status");
        string urgency = req.get_param_value("urgency");
        if (status == "all") status = "";
        auto matches = [&](const Request& r) {
            if (!status.empty() && r.status != status) return false;
            if (!urgency.empty() && r.urgency != urgency) return false;
            return true;
        };

        string ref = trimCopy(req.get_param_value("ref"));
        if (!ref.empty()) {
            int id = parseReference("REQ-", ref);
            auto it = gState.requests.find(id);
            if (it == gState.requests.end()) {
                sendError(res, 404, "Request not found.");
                return;
            }
            bool allowed = (me->role == "ngo" && it->second.ngoId == me->id) ||
                           (me->role == "provider" && isProviderRequest(it->second, me->id));
            if (!allowed) {
                sendError(res, 404, "Request not found.");
                return;
            }
            sendJson(res, json{{"requests", json::array({requestJson(it->second)})}});
            return;
        }

        vector<int> orderedIds;
        unordered_map<int, int> priorityRank;
        if (me->role == "provider") {
            vector<int> pending = providerPriorityOrder(gState, me->id);  // PQ order
            for (int id : pending) priorityRank[id] = (int)priorityRank.size() + 1;
            for (int id : pending) {
                auto it = gState.requests.find(id);
                if (it != gState.requests.end() && matches(it->second)) orderedIds.push_back(id);
            }
            vector<const Request*> others;
            for (auto& pair : gState.requests) {
                const Request& r = pair.second;
                if (r.status == "pending") continue;
                if (!isProviderRequest(r, me->id)) continue;
                if (!matches(r)) continue;
                others.push_back(&r);
            }
            sort(others.begin(), others.end(), [](const Request* a, const Request* b) {
                return a->updatedAt > b->updatedAt;
            });
            for (const Request* r : others) orderedIds.push_back(r->id);
        } else {
            vector<const Request*> mine;
            for (auto& pair : gState.requests) {
                const Request& r = pair.second;
                if (r.ngoId != me->id || !matches(r)) continue;
                mine.push_back(&r);
            }
            sort(mine.begin(), mine.end(), [](const Request* a, const Request* b) {
                return a->updatedAt > b->updatedAt;
            });
            for (const Request* r : mine) orderedIds.push_back(r->id);
        }

        json items = json::array();
        for (int id : orderedIds) {
            auto it = gState.requests.find(id);
            if (it == gState.requests.end()) continue;
            json j = requestJson(it->second);
            if (it->second.status == "pending" && priorityRank.count(id))
                j["priorityRank"] = priorityRank[id];
            items.push_back(j);
        }
        sendJson(res, json{{"requests", items}});
    });

    svr.Get(R"(/api/v1/requests/(\d+))", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);
        int id = stoi(req.matches[1].str());
        auto it = gState.requests.find(id);
        if (it == gState.requests.end()) {
            sendError(res, 404, "Request not found.");
            return;
        }
        bool allowed = (me->role == "ngo" && it->second.ngoId == me->id) ||
                       (me->role == "provider" && isProviderRequest(it->second, me->id));
        if (!allowed) {
            sendError(res, 404, "Request not found.");
            return;
        }
        sendJson(res, json{{"request", requestJson(it->second)}});
    });

    svr.Post(R"(/api/v1/requests/(\d+)/accept)", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!req.body.empty() && !parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        int quantity = (int)jsLL(body, "quantity");
        int collectionId = 0;
        string err;
        if (!acceptRequest(gState, id, me->id, quantity, collectionId, err)) {
            sendError(res, err.find("not found") != string::npos ? 404 : 400, err);
            return;
        }
        auto rit = gState.requests.find(id);
        auto cit = gState.collections.find(collectionId);
        sendJson(res, json{
            {"request", requestJson(rit->second)},
            {"collection", cit != gState.collections.end() ? collectionJson(cit->second) : json::object()},
            {"donation", donationJson(gState.donations[rit->second.donationId])}
        });
    });

    svr.Post(R"(/api/v1/requests/(\d+)/reject)", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!req.body.empty() && !parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        string err;
        if (!rejectRequest(gState, id, me->id, jsStr(body, "reason"), err)) {
            sendError(res, err.find("not found") != string::npos ? 404 : 400, err);
            return;
        }
        sendJson(res, json{{"request", requestJson(gState.requests[id])}});
    });

    svr.Post(R"(/api/v1/requests/(\d+)/cancel)", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "ngo");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        string err;
        if (!cancelRequestByNgo(gState, id, me->id, err)) {
            sendError(res, err.find("not found") != string::npos ? 404 : 400, err);
            return;
        }
        sendJson(res, json{{"request", requestJson(gState.requests[id])}});
    });

    svr.Post("/api/v1/requests/accept-next", [](const httplib::Request& req, httplib::Response& res) {
        (void)req;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int collectionId = 0;
        string err;
        if (!acceptNextPriority(gState, me->id, collectionId, err)) {
            sendError(res, 409, err);
            return;
        }
        auto cit = gState.collections.find(collectionId);
        int requestId = cit != gState.collections.end() ? cit->second.requestId : 0;
        sendJson(res, json{
            {"request", requestJson(gState.requests[requestId])},
            {"collection", collectionJson(cit->second)},
            {"donation", donationJson(gState.donations[cit->second.donationId])}
        });
    });
}

// =====================================================================
//  COLLECTIONS
// =====================================================================

static void registerCollectionRoutes(httplib::Server& svr) {
    svr.Get("/api/v1/collections", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);

        vector<const Collection*> rows;
        unordered_map<int, int> position;
        int nextId = 0;

        if (me->role == "provider") {
            vector<int> fifo = providerFifoOrder(gState, me->id);     // actual FIFO queue
            for (int i = 0; i < (int)fifo.size(); i++) position[fifo[i]] = i + 1;
            if (!fifo.empty()) nextId = fifo.front();
            for (auto& pair : gState.collections)
                if (pair.second.providerId == me->id) rows.push_back(&pair.second);
            sort(rows.begin(), rows.end(), [&](const Collection* a, const Collection* b) {
                bool ap = a->status == "pending", bp = b->status == "pending";
                if (ap != bp) return ap;
                if (ap) {
                    int pa = position.count(a->id) ? position[a->id] : 999999;
                    int pb = position.count(b->id) ? position[b->id] : 999999;
                    return pa < pb;
                }
                return a->updatedAt > b->updatedAt;
            });
        } else {
            for (auto& pair : gState.collections) {
                auto rit = gState.requests.find(pair.second.requestId);
                if (rit != gState.requests.end() && rit->second.ngoId == me->id)
                    rows.push_back(&pair.second);
            }
            sort(rows.begin(), rows.end(), [&](const Collection* a, const Collection* b) {
                bool ap = a->status == "pending", bp = b->status == "pending";
                if (ap != bp) return ap;
                if (ap) {
                    auto da = gState.donations.find(a->donationId);
                    auto db = gState.donations.find(b->donationId);
                    long long dla = da != gState.donations.end() ? da->second.deadlineAt : 0;
                    long long dlb = db != gState.donations.end() ? db->second.deadlineAt : 0;
                    return dla < dlb;
                }
                return a->updatedAt > b->updatedAt;
            });
            for (const Collection* c : rows) {
                if (c->status == "pending") {
                    nextId = c->id;
                    break;
                }
            }
        }

        json items = json::array();
        for (const Collection* c : rows) {
            bool isNext = (c->id == nextId);
            int pos = position.count(c->id) ? position[c->id] : 0;
            items.push_back(collectionJson(*c, isNext, pos));
        }
        sendJson(res, json{{"collections", items}, {"nextId", nextId}});
    });

    svr.Get(R"(/api/v1/collections/(\d+))", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);
        int id = stoi(req.matches[1].str());
        auto it = gState.collections.find(id);
        if (it == gState.collections.end()) {
            sendError(res, 404, "Collection not found.");
            return;
        }
        bool allowed = false;
        if (me->role == "provider" && it->second.providerId == me->id) allowed = true;
        if (me->role == "ngo") {
            auto rit = gState.requests.find(it->second.requestId);
            if (rit != gState.requests.end() && rit->second.ngoId == me->id) allowed = true;
        }
        if (!allowed) {
            sendError(res, 404, "Collection not found.");
            return;
        }
        sendJson(res, json{{"collection", collectionJson(it->second)}});
    });

    svr.Post("/api/v1/collections/process-next", [](const httplib::Request& req, httplib::Response& res) {
        (void)req;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        refreshExpirations(gState);
        vector<int> fifo = providerFifoOrder(gState, me->id);
        if (fifo.empty()) {
            sendError(res, 404, "No collections are waiting right now.");
            return;
        }
        auto it = gState.collections.find(fifo.front());
        if (it == gState.collections.end()) {
            sendError(res, 404, "No collections are waiting right now.");
            return;
        }
        sendJson(res, json{{"collection", collectionJson(it->second, true, 1)}});
    });

    svr.Post(R"(/api/v1/collections/(\d+)/complete)", [](const httplib::Request& req, httplib::Response& res) {
        (void)req;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        string err;
        if (!completeCollection(gState, id, me->id, err)) {
            sendError(res, err.find("not found") != string::npos ? 404 : 400, err);
            return;
        }
        auto cit = gState.collections.find(id);
        auto dit = gState.donations.find(cit->second.donationId);
        sendJson(res, json{
            {"collection", collectionJson(cit->second)},
            {"donation", dit != gState.donations.end() ? donationJson(dit->second) : json::object()}
        });
    });

    svr.Post(R"(/api/v1/collections/(\d+)/cancel)", [](const httplib::Request& req, httplib::Response& res) {
        json body;
        if (!req.body.empty() && !parseJsonBody(req, res, body)) return;
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        int id = stoi(req.matches[1].str());
        string err;
        if (!cancelCollection(gState, id, me->id, jsStr(body, "reason"), err)) {
            sendError(res, err.find("not found") != string::npos ? 404 : 400, err);
            return;
        }
        sendJson(res, json{{"collection", collectionJson(gState.collections[id])}});
    });
}

// =====================================================================
//  DASHBOARD, EXPIRY, HISTORY, ANALYTICS, ACTIVITY
// =====================================================================

static void registerInsightRoutes(httplib::Server& svr) {
    svr.Get("/api/v1/dashboard", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);

        if (me->role == "provider") {
            long long available = 0, reserved = 0, completed = 0;
            int activeDonations = 0;
            for (auto& pair : gState.donations) {
                const Donation& d = pair.second;
                if (d.providerId != me->id) continue;
                if (d.status == "active") {
                    activeDonations++;
                    available += d.availableQty;
                    reserved += d.reservedQty;
                }
                completed += d.completedQty;
            }
            int incoming = 0, urgent = 0;
            for (auto& pair : gState.requests) {
                const Request& r = pair.second;
                if (r.status != "pending" || !isProviderRequest(r, me->id)) continue;
                incoming++;
                if (r.urgency == "critical" || r.urgency == "high") urgent++;
            }
            vector<int> fifo = providerFifoOrder(gState, me->id);
            json nextCollection = json(nullptr);
            if (!fifo.empty()) {
                auto cit = gState.collections.find(fifo.front());
                if (cit != gState.collections.end())
                    nextCollection = collectionJson(cit->second, true, 1);
            }

            json attention = json::array();
            vector<int> order = donationsByDeadline(gState);
            for (int id : order) {
                if ((int)attention.size() >= 5) break;
                auto it = gState.donations.find(id);
                if (it == gState.donations.end()) continue;
                const Donation& d = it->second;
                if (d.providerId != me->id || d.availableQty <= 0) continue;
                if (d.deadlineAt - nowUnix() > 3 * 3600) continue;
                attention.push_back(donationJson(d));
            }

            json topRequests = json::array();
            vector<int> pending = providerPriorityOrder(gState, me->id);
            for (int i = 0; i < (int)pending.size() && i < 4; i++) {
                auto it = gState.requests.find(pending[i]);
                if (it == gState.requests.end()) continue;
                json j = requestJson(it->second);
                j["priorityRank"] = i + 1;
                topRequests.push_back(j);
            }

            vector<const Donation*> recent;
            for (auto& pair : gState.donations)
                if (pair.second.providerId == me->id) recent.push_back(&pair.second);
            sort(recent.begin(), recent.end(), [](const Donation* a, const Donation* b) {
                return a->createdAt > b->createdAt;
            });
            json recentJson = json::array();
            for (int i = 0; i < (int)recent.size() && i < 5; i++)
                recentJson.push_back(donationJson(*recent[i]));

            long long currentWeek = weekStartOf(nowUnix());
            json weekly = json::array();
            for (int w = 5; w >= 0; w--) {
                long long start = currentWeek - w * 604800LL;
                long long portion = 0;
                for (const HistoryNode* n = gState.historyHead; n; n = n->next)
                    if (n->providerId == me->id && weekStartOf(n->completedAt) == start)
                        portion += n->quantity;
                weekly.push_back(json{{"weekStart", start}, {"portions", portion}});
            }

            sendJson(res, json{
                {"role", "provider"},
                {"orgName", me->orgName},
                {"stats", json{
                    {"activeDonations", activeDonations},
                    {"availablePortions", available},
                    {"reservedPortions", reserved},
                    {"incomingRequests", incoming},
                    {"urgentRequests", urgent},
                    {"upcomingCollections", (int)fifo.size()},
                    {"completedPortions", completed}
                }},
                {"attention", attention},
                {"topRequests", topRequests},
                {"nextCollection", nextCollection},
                {"recentDonations", recentJson},
                {"weekly", weekly}
            });
            return;
        }

        // NGO dashboard
        int pendingRequests = 0, acceptedRequests = 0;
        for (auto& pair : gState.requests) {
            const Request& r = pair.second;
            if (r.ngoId != me->id) continue;
            if (r.status == "pending") pendingRequests++;
            if (r.status == "accepted" || r.status == "partially_accepted") acceptedRequests++;
        }
        long long received = 0;
        int completedCollections = 0;
        json recentReceived = json::array();
        vector<const HistoryNode*> mine;
        for (const HistoryNode* n = gState.historyHead; n; n = n->next)
            if (n->ngoId == me->id) mine.push_back(n);
        for (const HistoryNode* n : mine) {
            received += n->quantity;
            completedCollections++;
        }
        for (int i = (int)mine.size() - 1; i >= 0 && (int)recentReceived.size() < 5; i--)
            recentReceived.push_back(historyJson(mine[i]));

        vector<const Collection*> upcoming;
        for (auto& pair : gState.collections) {
            const Collection& c = pair.second;
            if (c.status != "pending") continue;
            auto rit = gState.requests.find(c.requestId);
            if (rit != gState.requests.end() && rit->second.ngoId == me->id)
                upcoming.push_back(&c);
        }
        sort(upcoming.begin(), upcoming.end(), [](const Collection* a, const Collection* b) {
            auto da = gState.donations.find(a->donationId);
            auto db = gState.donations.find(b->donationId);
            long long dla = da != gState.donations.end() ? da->second.deadlineAt : 0;
            long long dlb = db != gState.donations.end() ? db->second.deadlineAt : 0;
            return dla < dlb;
        });
        json nextCollection = upcoming.empty() ? json(nullptr) : collectionJson(*upcoming[0], true, 1);

        string preferredCategory;
        long long latestRequest = 0;
        for (auto& pair : gState.requests) {
            const Request& r = pair.second;
            if (r.ngoId != me->id || r.createdAt < latestRequest) continue;
            auto dit = gState.donations.find(r.donationId);
            if (dit == gState.donations.end()) continue;
            latestRequest = r.createdAt;
            preferredCategory = dit->second.category;
        }

        json suitable = json::array();
        vector<int> heapOrder = donationsByDeadline(gState);
        for (int id : heapOrder) {
            if ((int)suitable.size() >= 3) break;
            auto it = gState.donations.find(id);
            if (it == gState.donations.end()) continue;
            if (!donationRequestable(it->second)) continue;
            if (!preferredCategory.empty() && it->second.category != preferredCategory) continue;
            suitable.push_back(donationJson(it->second));
        }
        json availableNow = json::array();
        for (int id : heapOrder) {
            if ((int)availableNow.size() >= 6) break;
            auto it = gState.donations.find(id);
            if (it != gState.donations.end() && donationRequestable(it->second))
                availableNow.push_back(donationJson(it->second));
        }
        vector<const Request*> myRequests;
        for (auto& pair : gState.requests)
            if (pair.second.ngoId == me->id) myRequests.push_back(&pair.second);
        sort(myRequests.begin(), myRequests.end(), [](const Request* a, const Request* b) {
            return a->updatedAt > b->updatedAt;
        });
        json recentRequests = json::array();
        for (int i = 0; i < (int)myRequests.size() && i < 5; i++)
            recentRequests.push_back(requestJson(*myRequests[i]));

        long long currentWeek = weekStartOf(nowUnix());
        json weekly = json::array();
        for (int w = 5; w >= 0; w--) {
            long long start = currentWeek - w * 604800LL;
            long long portion = 0;
            for (const HistoryNode* n = gState.historyHead; n; n = n->next)
                if (n->ngoId == me->id && weekStartOf(n->completedAt) == start)
                    portion += n->quantity;
            weekly.push_back(json{{"weekStart", start}, {"portions", portion}});
        }

        sendJson(res, json{
            {"role", "ngo"},
            {"orgName", me->orgName},
            {"stats", json{
                {"pendingRequests", pendingRequests},
                {"acceptedRequests", acceptedRequests},
                {"upcomingCollections", (int)upcoming.size()},
                {"receivedPortions", received},
                {"completedCollections", completedCollections}
            }},
            {"suitableFood", suitable},
            {"availableNow", availableNow},
            {"recentRequests", recentRequests},
            {"nextCollection", nextCollection},
            {"recentReceived", recentReceived},
            {"weekly", weekly}
        });
    });

    svr.Get("/api/v1/expiry", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res, "provider");
        if (!me) return;
        refreshExpirations(gState);
        long long now = nowUnix();

        json within1 = json::array(), within3 = json::array(), later = json::array();
        vector<int> order = donationsByDeadline(gState);    // min-heap order
        for (int id : order) {
            auto it = gState.donations.find(id);
            if (it == gState.donations.end()) continue;
            const Donation& d = it->second;
            if (d.providerId != me->id || d.availableQty <= 0) continue;
            long long left = d.deadlineAt - now;
            if (left <= 3600) within1.push_back(donationJson(d));
            else if (left <= 10800) within3.push_back(donationJson(d));
            else later.push_back(donationJson(d));
        }
        vector<const Donation*> expired;
        for (auto& pair : gState.donations) {
            const Donation& d = pair.second;
            if (d.providerId == me->id && d.status == "expired" && d.expiredQty > 0)
                expired.push_back(&d);
        }
        sort(expired.begin(), expired.end(), [](const Donation* a, const Donation* b) {
            return a->deadlineAt > b->deadlineAt;
        });
        json expiredJson = json::array();
        for (int i = 0; i < (int)expired.size() && i < 20; i++)
            expiredJson.push_back(donationJson(*expired[i]));

        sendJson(res, json{{"within1", within1}, {"within3", within3},
                           {"later", later}, {"expired", expiredJson}});
    });

    svr.Get("/api/v1/history", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);

        long long from = queryLong(req, "from");
        long long to = queryLong(req, "to");
        string ref = trimCopy(req.get_param_value("ref"));

        vector<const HistoryNode*> matched;
        // walk the actual singly linked list, then show newest first
        for (const HistoryNode* n = gState.historyHead; n; n = n->next) {
            if (me->role == "provider" && n->providerId != me->id) continue;
            if (me->role == "ngo" && n->ngoId != me->id) continue;
            if (from > 0 && n->completedAt < from) continue;
            if (to > 0 && n->completedAt > to) continue;
            if (!ref.empty() && n->reference != ref) continue;
            matched.push_back(n);
        }
        long long totalPortions = 0;
        json items = json::array();
        for (int i = (int)matched.size() - 1; i >= 0; i--) {
            totalPortions += matched[i]->quantity;
            items.push_back(historyJson(matched[i]));
        }
        sendJson(res, json{
            {"history", items},
            {"totals", json{{"collections", matched.size()}, {"portions", totalPortions}}}
        });
    });

    svr.Get("/api/v1/analytics", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);

        const vector<string> categories = {"cooked", "bakery", "packaged",
                                           "produce", "snacks", "other"};
        map<string, long long> categoryTotals;
        for (auto& c : categories) categoryTotals[c] = 0;

        json totals;
        long long currentWeek = weekStartOf(nowUnix());
        map<long long, long long> portionsByWeek;
        map<long long, long long> collectionsByWeek;
        for (int w = 7; w >= 0; w--) {
            portionsByWeek[currentWeek - w * 604800LL] = 0;
            collectionsByWeek[currentWeek - w * 604800LL] = 0;
        }

        if (me->role == "provider") {
            long long published = 0, available = 0, reserved = 0, completed = 0,
                      expired = 0, cancelled = 0;
            int donationsCount = 0;
            for (auto& pair : gState.donations) {
                const Donation& d = pair.second;
                if (d.providerId != me->id) continue;
                donationsCount++;
                published += d.totalQty;
                available += d.availableQty;
                reserved += d.reservedQty;
                completed += d.completedQty;
                expired += d.expiredQty;
                cancelled += d.cancelledQty;
                if (categoryTotals.count(d.category)) categoryTotals[d.category] += d.totalQty;
            }
            int collectionsCompleted = 0;
            for (const HistoryNode* n = gState.historyHead; n; n = n->next) {
                if (n->providerId != me->id) continue;
                collectionsCompleted++;
                long long start = weekStartOf(n->completedAt);
                if (portionsByWeek.count(start)) {
                    portionsByWeek[start] += n->quantity;
                    collectionsByWeek[start]++;
                }
            }
            totals = json{{"published", published}, {"available", available},
                          {"reserved", reserved}, {"completed", completed},
                          {"expired", expired}, {"cancelled", cancelled},
                          {"collectionsCompleted", collectionsCompleted},
                          {"donationsCount", donationsCount}};
        } else {
            long long requested = 0, accepted = 0, received = 0, unfulfilled = 0;
            int requestsCount = 0, collectionsCompleted = 0;
            for (auto& pair : gState.requests) {
                const Request& r = pair.second;
                if (r.ngoId != me->id) continue;
                requestsCount++;
                requested += r.requestedQty;
                accepted += r.acceptedQty;
                if (r.status != "pending") unfulfilled += max(0, r.requestedQty - r.acceptedQty);
            }
            for (const HistoryNode* n = gState.historyHead; n; n = n->next) {
                if (n->ngoId != me->id) continue;
                collectionsCompleted++;
                received += n->quantity;
                auto dit = gState.donations.find(n->donationId);
                if (dit != gState.donations.end() && categoryTotals.count(dit->second.category))
                    categoryTotals[dit->second.category] += n->quantity;
                long long start = weekStartOf(n->completedAt);
                if (portionsByWeek.count(start)) {
                    portionsByWeek[start] += n->quantity;
                    collectionsByWeek[start]++;
                }
            }
            totals = json{{"requested", requested}, {"accepted", accepted},
                          {"received", received}, {"unfulfilled", unfulfilled},
                          {"collectionsCompleted", collectionsCompleted},
                          {"requestsCount", requestsCount}};
        }

        json categoryJson = json::array();
        for (auto& c : categories)
            categoryJson.push_back(json{{"category", c}, {"portions", categoryTotals[c]}});

        json weekly = json::array();
        for (auto& entry : portionsByWeek) {
            weekly.push_back(json{{"weekStart", entry.first},
                                  {"portions", entry.second},
                                  {"collections", collectionsByWeek[entry.first]}});
        }
        sendJson(res, json{{"totals", totals}, {"categories", categoryJson},
                           {"weekly", weekly}});
    });

    svr.Get("/api/v1/activity", [](const httplib::Request& req, httplib::Response& res) {
        lock_guard<mutex> lock(gMutex);
        User* me = requireAuth(req, res);
        if (!me) return;
        refreshExpirations(gState);

        struct Event {
            long long at = 0;
            string type;
            string message;
            string entity;
            int entityId = 0;
            string reference;
        };
        vector<Event> events;

        auto userName = [&](int id) {
            auto it = gState.users.find(id);
            return it != gState.users.end() ? it->second.orgName : string("An organization");
        };
        auto foodOf = [&](int donationId) {
            auto it = gState.donations.find(donationId);
            return it != gState.donations.end() ? it->second.foodName : string("food");
        };

        if (me->role == "provider") {
            for (auto& pair : gState.requests) {
                const Request& r = pair.second;
                if (r.status != "pending" || !isProviderRequest(r, me->id)) continue;
                events.push_back({r.createdAt, "request_received",
                                  userName(r.ngoId) + " requested " + to_string(r.requestedQty) +
                                      " portions of " + foodOf(r.donationId) + ".",
                                  "request", r.id, reqRef(r.id)});
            }
            for (auto& pair : gState.collections) {
                const Collection& c = pair.second;
                if (c.providerId != me->id) continue;
                auto rit = gState.requests.find(c.requestId);
                string ngoName = rit != gState.requests.end() ? userName(rit->second.ngoId) : "An NGO";
                string food = foodOf(c.donationId);
                if (c.status == "pending") {
                    events.push_back({c.createdAt, "collection_created",
                                      "You accepted " + to_string(c.qty) + " portions of " +
                                          food + " for " + ngoName + ".",
                                      "collection", c.id, colRef(c.id)});
                } else if (c.status == "completed") {
                    events.push_back({c.completedAt, "collection_completed",
                                      colRef(c.id) + " completed: " + to_string(c.qty) +
                                          " portions of " + food + " collected by " + ngoName + ".",
                                      "collection", c.id, colRef(c.id)});
                } else if (c.status == "cancelled") {
                    events.push_back({c.updatedAt, "collection_cancelled",
                                      colRef(c.id) + " was cancelled for " + food + ".",
                                      "collection", c.id, colRef(c.id)});
                } else if (c.status == "expired") {
                    events.push_back({c.updatedAt, "collection_expired",
                                      colRef(c.id) + " expired before collection (" + food + ").",
                                      "collection", c.id, colRef(c.id)});
                }
            }
            for (auto& pair : gState.donations) {
                const Donation& d = pair.second;
                if (d.providerId != me->id || d.status != "expired" || d.expiredQty <= 0) continue;
                events.push_back({d.deadlineAt, "donation_expired",
                                  donRef(d.id) + " expired with " + to_string(d.expiredQty) +
                                      " uncollected portions.",
                                  "donation", d.id, donRef(d.id)});
            }
        } else {
            for (auto& pair : gState.requests) {
                const Request& r = pair.second;
                if (r.ngoId != me->id) continue;
                string food = foodOf(r.donationId);
                events.push_back({r.createdAt, "request_submitted",
                                  "You requested " + to_string(r.requestedQty) +
                                      " portions of " + food + ".",
                                  "request", r.id, reqRef(r.id)});
                if (r.status == "rejected") {
                    events.push_back({r.updatedAt, "request_rejected",
                                      "Your request for " + food + " was declined.",
                                      "request", r.id, reqRef(r.id)});
                } else if (r.status == "cancelled") {
                    events.push_back({r.updatedAt, "request_cancelled",
                                      "Your request for " + food + " was cancelled.",
                                      "request", r.id, reqRef(r.id)});
                } else if (r.status == "expired") {
                    events.push_back({r.updatedAt, "request_expired",
                                      "Your request for " + food + " expired.",
                                      "request", r.id, reqRef(r.id)});
                }
            }
            for (auto& pair : gState.collections) {
                const Collection& c = pair.second;
                auto rit = gState.requests.find(c.requestId);
                if (rit == gState.requests.end() || rit->second.ngoId != me->id) continue;
                string food = foodOf(c.donationId);
                string provider = userName(c.providerId);
                if (c.status == "pending") {
                    events.push_back({c.createdAt, "collection_created",
                                      provider + " accepted " + to_string(c.qty) +
                                          " portions of " + food + ".",
                                      "collection", c.id, colRef(c.id)});
                } else if (c.status == "completed") {
                    events.push_back({c.completedAt, "collection_completed",
                                      "You collected " + to_string(c.qty) + " portions of " +
                                          food + ".",
                                      "collection", c.id, colRef(c.id)});
                } else if (c.status == "cancelled") {
                    events.push_back({c.updatedAt, "collection_cancelled",
                                      "Collection " + colRef(c.id) + " was cancelled.",
                                      "collection", c.id, colRef(c.id)});
                } else if (c.status == "expired") {
                    events.push_back({c.updatedAt, "collection_expired",
                                      "Collection " + colRef(c.id) + " expired before pickup.",
                                      "collection", c.id, colRef(c.id)});
                }
            }
        }

        sort(events.begin(), events.end(), [](const Event& a, const Event& b) {
            return a.at > b.at;
        });
        json items = json::array();
        for (int i = 0; i < (int)events.size() && i < 15; i++) {
            items.push_back(json{
                {"at", events[i].at}, {"type", events[i].type},
                {"message", events[i].message}, {"entity", events[i].entity},
                {"entityId", events[i].entityId}, {"reference", events[i].reference}
            });
        }
        sendJson(res, json{{"items", items}});
    });
}

// =====================================================================
//  main
// =====================================================================

int main() {
    if (sodium_init() < 0) {
        fprintf(stderr, "MealConnect could not initialise libsodium.\n");
        return 1;
    }

    gUploadDir = envStr("MC_UPLOAD_DIR", "uploads");
    string dbPath = envStr("MC_DB_PATH", "data/mealconnect.db");
    filesystem::path dbParent = filesystem::path(dbPath).parent_path();
    if (!dbParent.empty()) filesystem::create_directories(dbParent);
    filesystem::create_directories(gUploadDir);

    if (dbPath != "data/mealconnect.db" && !filesystem::exists(dbPath) &&
        filesystem::exists("data/mealconnect.db")) {
        error_code ec;
        filesystem::copy_file("data/mealconnect.db", dbPath, ec);
    }

    string err;
    if (!dbOpen(dbPath, gState.db, err)) {
        fprintf(stderr, "MealConnect database error: %s\n", err.c_str());
        return 1;
    }
    dbInit(gState.db);
    dbPurgeExpiredSessions(gState.db);
    rebuildMemory(gState);

    string distCandidate = envStr("MC_DIST_DIR", "../frontend/dist");
    if (filesystem::exists(distCandidate + "/index.html"))
        gDistDir = distCandidate;

    httplib::Server svr;
    svr.set_payload_max_length(8 * 1024 * 1024);

    svr.set_pre_routing_handler([](const httplib::Request& req, httplib::Response& res) {
        res.set_header("X-Content-Type-Options", "nosniff");
        res.set_header("X-Frame-Options", "DENY");
        res.set_header("Referrer-Policy", "same-origin");
        if (req.method != "GET" && req.path.rfind("/api/", 0) == 0) {
            if (req.get_header_value("X-Requested-With") != "MealConnect") {
                sendError(res, 403, "Missing request verification header.");
                return httplib::Server::HandlerResponse::Handled;
            }
        }
        return httplib::Server::HandlerResponse::Unhandled;
    });

    registerRoutes(svr);
    registerDonationRoutes(svr);
    registerRequestRoutes(svr);
    registerCollectionRoutes(svr);
    registerInsightRoutes(svr);

    // uploaded food photographs
    svr.Get(R"(/uploads/([A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)))",
            [](const httplib::Request& req, httplib::Response& res) {
                string name = req.matches[1].str();
                string path = gUploadDir + "/" + name;
                ifstream f(path, ios::binary);
                if (!f) {
                    res.status = 404;
                    res.set_content("Not found", "text/plain");
                    return;
                }
                string data((istreambuf_iterator<char>(f)), istreambuf_iterator<char>());
                string ext = name.substr(name.find_last_of('.') + 1);
                res.set_content(data, mimeForExt(ext));
                res.set_header("Cache-Control", "public, max-age=86400");
            });

    // optional production build of the React app
    svr.Get(R"(/.*)", [](const httplib::Request& req, httplib::Response& res) {
        if (gDistDir.empty() || req.path.rfind("/api/", 0) == 0 ||
            req.path.rfind("/uploads/", 0) == 0 || req.path.find("..") != string::npos) {
            sendError(res, 404, "Not found.");
            return;
        }
        string path = req.path == "/" ? "/index.html" : req.path;
        string full = gDistDir + path;
        ifstream f(full, ios::binary);
        if (f && filesystem::is_regular_file(full)) {
            string data((istreambuf_iterator<char>(f)), istreambuf_iterator<char>());
            string ext = toLower(full.substr(full.find_last_of('.') + 1));
            string mime = "application/octet-stream";
            if (ext == "html") mime = "text/html; charset=utf-8";
            else if (ext == "js") mime = "application/javascript; charset=utf-8";
            else if (ext == "css") mime = "text/css; charset=utf-8";
            else if (ext == "svg") mime = "image/svg+xml";
            else if (ext == "png") mime = "image/png";
            else if (ext == "jpg" || ext == "jpeg") mime = "image/jpeg";
            else if (ext == "webp") mime = "image/webp";
            else if (ext == "ico") mime = "image/x-icon";
            else if (ext == "woff2") mime = "font/woff2";
            else if (ext == "woff") mime = "font/woff";
            else if (ext == "json") mime = "application/json; charset=utf-8";
            if (path.rfind("/assets/", 0) == 0)
                res.set_header("Cache-Control", "public, max-age=31536000, immutable");
            else if (ext == "html")
                res.set_header("Cache-Control", "no-cache");
            res.set_content(data, mime);
            return;
        }
        ifstream index(gDistDir + "/index.html", ios::binary);
        if (index) {
            string data((istreambuf_iterator<char>(index)), istreambuf_iterator<char>());
            res.set_header("Cache-Control", "no-cache");
            res.set_content(data, "text/html; charset=utf-8");
            return;
        }
        sendError(res, 404, "Not found.");
    });

    int port = envPort("PORT", 8080);

    printf("\n  MealConnect Server\n");
    printf("  ------------------\n");
    printf("  Listening : http://0.0.0.0:%d\n", port);
    printf("  Health    : http://localhost:%d/api/v1/health\n", port);
    printf("  Database  : %s\n", dbPath.c_str());
    printf("  Uploads   : %s\n", gUploadDir.c_str());
    printf("  Frontend  : %s\n\n", gDistDir.empty() ? "(dev proxy mode)" : gDistDir.c_str());

    if (!svr.listen("0.0.0.0", port)) {
        fprintf(stderr, "MealConnect could not start on port %d.\n", port);
        return 1;
    }
    freeHistory(gState);
    return 0;
}

