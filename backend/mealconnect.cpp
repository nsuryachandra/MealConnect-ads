// MealConnect - core business logic.
// Hash maps, min-heap, priority queue, per-provider FIFO queues and the
// manual linked list are all exercised by the real product workflow here.
#include "mealconnect.h"
#include "database.h"
#include <sodium.h>
#include <algorithm>
#include <chrono>
#include <cstdio>
#include <set>
#include <unordered_set>

// ---------- small helpers ----------

long long nowUnix() {
    return chrono::duration_cast<chrono::seconds>(
               chrono::system_clock::now().time_since_epoch()).count();
}

string donRef(int id) { return "DON-" + string(6 - to_string(id).size(), '0') + to_string(id); }
string reqRef(int id) { return "REQ-" + string(6 - to_string(id).size(), '0') + to_string(id); }
string colRef(int id) { return "COL-" + string(6 - to_string(id).size(), '0') + to_string(id); }

bool isValidCategory(const string& c) {
    return c == "cooked" || c == "bakery" || c == "packaged" ||
           c == "produce" || c == "snacks" || c == "other";
}

bool isValidProviderType(const string& t) {
    return t == "restaurant" || t == "bakery" || t == "hotel" ||
           t == "cafe" || t == "grocery_store" || t == "canteen" ||
           t == "caterer" || t == "community_kitchen" ||
           t == "event_organizer" || t == "individual" || t == "other";
}

bool isValidUrgency(const string& u) {
    return u == "normal" || u == "high" || u == "critical";
}

static int urgencyValue(const string& u) {
    if (u == "critical") return 0;
    if (u == "high") return 1;
    return 2;
}

static string trim(const string& v) {
    size_t a = v.find_first_not_of(" \t\r\n");
    if (a == string::npos) return "";
    size_t b = v.find_last_not_of(" \t\r\n");
    return v.substr(a, b - a + 1);
}

static string lower(string v) {
    transform(v.begin(), v.end(), v.begin(), [](unsigned char c) { return (char)tolower(c); });
    return v;
}

bool RequestCmp::operator()(const Request& a, const Request& b) const {
    int ra = urgencyValue(a.urgency), rb = urgencyValue(b.urgency);
    if (ra != rb) return ra > rb;                            // critical first
    if (a.createdAt != b.createdAt) return a.createdAt > b.createdAt; // earlier first
    return a.id > b.id;                                      // deterministic tie-break
}

// ---------- users ----------

User* findUserById(AppState& s, int id) {
    auto it = s.users.find(id);      // hash lookup
    return it == s.users.end() ? nullptr : &it->second;
}

User* findUserByEmail(AppState& s, const string& email) {
    auto it = s.emailToId.find(lower(trim(email)));  // hash lookup
    if (it == s.emailToId.end()) return nullptr;
    return findUserById(s, it->second);
}

static bool hashPassword(const string& password, string& out) {
    char hashed[crypto_pwhash_STRBYTES];
    if (crypto_pwhash_str(hashed, password.c_str(), password.size(),
                          crypto_pwhash_OPSLIMIT_INTERACTIVE,
                          crypto_pwhash_MEMLIMIT_INTERACTIVE) != 0) return false;
    out = hashed;
    return true;
}

static bool verifyPassword(const string& stored, const string& password) {
    return crypto_pwhash_str_verify(stored.c_str(), password.c_str(), password.size()) == 0;
}

static string validateProfile(const string& role, const User& u) {
    if (role != "provider" && role != "ngo") return "Choose a valid account type.";
    if (trim(u.orgName).empty() || u.orgName.size() > 120) return "Organization name is required.";
    if (trim(u.contactPerson).empty() || u.contactPerson.size() > 80) return "Contact person is required.";
    if (u.email.size() > 160 || u.email.find('@') == string::npos ||
        u.email.find('.', u.email.find('@')) == string::npos) return "Enter a valid email address.";
    if (trim(u.phone).empty() || u.phone.size() > 40) return "Phone number is required.";
    if (trim(u.address).empty() || u.address.size() > 300) return "Address is required.";
    if (role == "provider" && !isValidProviderType(u.providerType))
        return "Choose a valid provider type.";
    return "";
}

bool registerUser(AppState& s, User& u, const string& password, string& err) {
    u.orgName = trim(u.orgName);
    u.contactPerson = trim(u.contactPerson);
    u.email = lower(trim(u.email));
    u.phone = trim(u.phone);
    u.address = trim(u.address);
    u.providerType = u.role == "ngo" ? "" : lower(trim(u.providerType));
    err = validateProfile(u.role, u);
    if (!err.empty()) return false;
    if (password.size() < 8) return (err = "Password must be at least 8 characters."), false;
    if (password.size() > 200) return (err = "The password is too long."), false;
    if (findUserByEmail(s, u.email)) {
        err = "An account with this email already exists.";
        return false;
    }
    string hash;
    if (!hashPassword(password, hash)) {
        err = "Could not secure the password. Please retry.";
        return false;
    }
    u.passwordHash = hash;
    u.createdAt = nowUnix();
    long long id = dbInsertUser(s.db, u);
    if (id < 0) {
        err = "Could not create the account.";
        return false;
    }
    u.id = (int)id;
    s.users[u.id] = u;               // hash map insert
    s.emailToId[u.email] = u.id;     // email index
    return true;
}

User* authenticateUser(AppState& s, const string& email, const string& password) {
    User* u = findUserByEmail(s, email);      // hash lookup by email
    if (!u) return nullptr;
    if (!verifyPassword(u->passwordHash, password)) return nullptr;
    return u;
}

bool updateUserProfile(AppState& s, int userId, User& updated, string& err) {
    User* current = findUserById(s, userId);
    if (!current) return (err = "Account not found."), false;

    updated.id = current->id;
    updated.role = current->role;
    updated.passwordHash = current->passwordHash;
    updated.createdAt = current->createdAt;
    updated.orgName = trim(updated.orgName);
    updated.contactPerson = trim(updated.contactPerson);
    updated.email = lower(trim(updated.email));
    updated.phone = trim(updated.phone);
    updated.address = trim(updated.address);
    updated.providerType = updated.role == "ngo" ? "" : lower(trim(updated.providerType));

    err = validateProfile(updated.role, updated);
    if (!err.empty()) return false;

    auto existing = s.emailToId.find(updated.email);
    if (existing != s.emailToId.end() && existing->second != updated.id) {
        err = "Another account already uses this email.";
        return false;
    }
    if (!dbUpdateUser(s.db, updated)) {
        err = "Could not save the profile.";
        return false;
    }
    if (current->email != updated.email) s.emailToId.erase(current->email);
    s.users[userId] = updated;
    s.emailToId[updated.email] = userId;
    return true;
}

bool changePassword(AppState& s, int userId, const string& currentPw,
                    const string& newPw, string& err) {
    User* u = findUserById(s, userId);
    if (!u) return (err = "Account not found."), false;
    if (!verifyPassword(u->passwordHash, currentPw)) {
        err = "Your current password is not correct.";
        return false;
    }
    if (newPw.size() < 8) {
        err = "The new password must be at least 8 characters.";
        return false;
    }
    if (newPw.size() > 200) {
        err = "The new password is too long.";
        return false;
    }
    User updated = *u;
    if (!hashPassword(newPw, updated.passwordHash)) {
        err = "Could not secure the new password.";
        return false;
    }
    if (!dbUpdateUser(s.db, updated)) {
        err = "Could not save the new password.";
        return false;
    }
    s.users[userId] = updated;
    return true;
}

// ---------- expiry (uses the min-heap) ----------

static void applyExpiry(AppState& s, Donation expired) {
    long long now = nowUnix();
    long long newExpired = 0;
    vector<Request> changedRequests;
    vector<Collection> changedCollections;

    newExpired += expired.availableQty;
    expired.availableQty = 0;
    expired.status = "expired";

    for (auto& pair : s.collections) {
        Collection& c = pair.second;
        if (c.donationId != expired.id || c.status != "pending") continue;
        Collection nc = c;
        nc.status = "expired";
        nc.updatedAt = now;
        newExpired += nc.qty;
        expired.reservedQty -= nc.qty;
        changedCollections.push_back(nc);

        auto rit = s.requests.find(c.requestId);
        if (rit != s.requests.end() && rit->second.status != "completed") {
            Request nr = rit->second;
            nr.status = "expired";
            nr.updatedAt = now;
            changedRequests.push_back(nr);
        }
    }
    for (auto& pair : s.requests) {
        Request& r = pair.second;
        if (r.donationId != expired.id || r.status != "pending") continue;
        bool already = false;
        for (auto& taken : changedRequests)
            if (taken.id == r.id) already = true;
        if (already) continue;
        Request nr = r;
        nr.status = "expired";
        nr.updatedAt = now;
        changedRequests.push_back(nr);
    }
    expired.expiredQty += newExpired;
    if (expired.reservedQty < 0) expired.reservedQty = 0;

    // persist atomically; only then update memory (always consistent)
    dbExec(s.db, "BEGIN IMMEDIATE");
    bool ok = dbUpdateDonation(s.db, expired);
    for (auto& r : changedRequests) ok = ok && dbUpdateRequest(s.db, r);
    for (auto& c : changedCollections) ok = ok && dbUpdateCollection(s.db, c);
    if (!ok) {
        dbExec(s.db, "ROLLBACK");
        fprintf(stderr, "[expiry] transaction failed for donation %d\n", expired.id);
        return;
    }
    dbExec(s.db, "COMMIT");

    s.donations[expired.id] = expired;
    for (auto& r : changedRequests) s.requests[r.id] = r;
    for (auto& c : changedCollections) s.collections[c.id] = c;
}

void refreshExpirations(AppState& s) {
    long long now = nowUnix();
    while (!s.expiryHeap.empty()) {
        HeapItem top = s.expiryHeap.top();
        if (top.deadline >= now) break;    // heap is ordered: nothing else is past
        s.expiryHeap.pop();
        auto it = s.donations.find(top.donationId);
        if (it == s.donations.end()) continue;
        Donation& d = it->second;
        if (d.status != "active" || d.deadlineAt != top.deadline) continue; // stale entry
        applyExpiry(s, d);
    }
}

void rebuildMemory(AppState& s) {
    dbLoadAll(s);
    refreshExpirations(s);
}

// ---------- donations ----------

bool donationRequestable(const Donation& d) {
    return d.status == "active" && d.availableQty > 0 && d.deadlineAt > nowUnix();
}

static string validateDonationFields(const Donation& d) {
    if (trim(d.foodName).empty() || d.foodName.size() > 120) return "Food name is required.";
    if (!isValidCategory(d.category)) return "Choose a valid food category.";
    if (d.totalQty <= 0 || d.totalQty > 100000) return "Portions must be a positive number.";
    if (trim(d.pickupAddress).empty() || d.pickupAddress.size() > 300)
        return "Pickup address is required.";
    if (d.prepAt <= 0 || d.prepAt > nowUnix() + 300)
        return "Preparation time cannot be in the future.";
    if (d.deadlineAt <= d.prepAt) return "The collection deadline must be after preparation.";
    if (d.deadlineAt <= nowUnix()) return "The collection deadline must be in the future.";
    if (d.description.size() > 2000 || d.storage.size() > 500 ||
        d.dietary.size() > 200 || d.allergens.size() > 300 ||
        d.pickupNotes.size() > 500) return "Some details are too long.";
    return "";
}

bool createDonation(AppState& s, Donation& d, string& err) {
    refreshExpirations(s);
    d.foodName = trim(d.foodName);
    d.pickupAddress = trim(d.pickupAddress);
    err = validateDonationFields(d);
    if (!err.empty()) return false;

    d.availableQty = d.totalQty;
    d.reservedQty = d.completedQty = d.expiredQty = d.cancelledQty = 0;
    d.status = "active";
    d.createdAt = nowUnix();
    long long id = dbInsertDonation(s.db, d);
    if (id < 0) return (err = "Could not publish the donation."), false;
    d.id = (int)id;
    s.donations[d.id] = d;                              // hash map
    s.expiryHeap.push({d.deadlineAt, d.id});            // min-heap insert
    return true;
}

bool updateDonation(AppState& s, int donationId, int userId, Donation& patch, string& err) {
    refreshExpirations(s);
    auto it = s.donations.find(donationId);
    if (it == s.donations.end() || it->second.providerId != userId)
        return (err = "Donation not found."), false;
    Donation d = it->second;
    if (d.status != "active")
        return (err = "Only active donations can be edited."), false;

    patch.foodName = trim(patch.foodName);
    patch.category = trim(patch.category);
    patch.pickupAddress = d.pickupAddress;
    patch.prepAt = d.prepAt;
    if (patch.foodName.empty() || patch.foodName.size() > 120)
        return (err = "Food name is required."), false;
    if (!isValidCategory(patch.category))
        return (err = "Choose a valid food category."), false;
    if (patch.category != d.category && (d.reservedQty > 0 || d.completedQty > 0))
        return (err = "The category cannot change after portions are committed."), false;
    if (patch.deadlineAt != d.deadlineAt) {
        if (d.reservedQty > 0)
            return (err = "The deadline cannot change while collections are committed."), false;
        if (patch.deadlineAt <= nowUnix() || patch.deadlineAt <= d.prepAt)
            return (err = "Choose a future collection deadline after preparation."), false;
    }
    if (patch.totalQty < d.totalQty)
        return (err = "Portions cannot be reduced below the published amount."), false;
    if (patch.totalQty > 100000) return (err = "Too many portions."), false;
    if (patch.description.size() > 2000 || patch.storage.size() > 500 ||
        patch.dietary.size() > 200 || patch.allergens.size() > 300 ||
        patch.pickupNotes.size() > 500) return (err = "Some details are too long."), false;

    patch.id = d.id;
    patch.providerId = d.providerId;
    patch.availableQty = d.availableQty + (patch.totalQty - d.totalQty);
    patch.reservedQty = d.reservedQty;
    patch.completedQty = d.completedQty;
    patch.expiredQty = d.expiredQty;
    patch.cancelledQty = d.cancelledQty;
    patch.imagePath = d.imagePath;
    patch.prepAt = d.prepAt;
    patch.status = d.status;
    patch.createdAt = d.createdAt;

    if (!dbUpdateDonation(s.db, patch)) return (err = "Could not save the donation."), false;
    s.donations[d.id] = patch;                          // hash map update
    if (patch.deadlineAt != d.deadlineAt)
        s.expiryHeap.push({patch.deadlineAt, patch.id}); // refresh heap entry
    return true;
}

bool cancelDonation(AppState& s, int donationId, int userId, string& err) {
    refreshExpirations(s);
    auto it = s.donations.find(donationId);
    if (it == s.donations.end() || it->second.providerId != userId)
        return (err = "Donation not found."), false;
    Donation d = it->second;
    if (d.status != "active") return (err = "This donation is no longer active."), false;
    if (d.reservedQty > 0)
        return (err = "Collections are already committed. Complete or cancel them first."), false;

    long long now = nowUnix();
    vector<Request> cancelled;
    for (auto& pair : s.requests) {
        Request& r = pair.second;
        if (r.donationId != d.id || r.status != "pending") continue;
        Request nr = r;
        nr.status = "cancelled";
        nr.updatedAt = now;
        cancelled.push_back(nr);
    }

    Donation updated = d;
    updated.cancelledQty += updated.availableQty;
    updated.availableQty = 0;
    updated.status = "cancelled";

    dbExec(s.db, "BEGIN IMMEDIATE");
    bool ok = dbUpdateDonation(s.db, updated);
    for (auto& r : cancelled) ok = ok && dbUpdateRequest(s.db, r);
    if (!ok) {
        dbExec(s.db, "ROLLBACK");
        return (err = "Could not cancel the donation."), false;
    }
    dbExec(s.db, "COMMIT");

    s.donations[d.id] = updated;
    for (auto& r : cancelled) s.requests[r.id] = r;
    return true;
}

vector<int> donationsByDeadline(AppState& s) {
    // Pop the whole min-heap in deadline order, then restore it.
    vector<HeapItem> temp;
    vector<int> order;
    unordered_set<int> seen;
    while (!s.expiryHeap.empty()) {
        HeapItem top = s.expiryHeap.top();
        s.expiryHeap.pop();
        auto it = s.donations.find(top.donationId);
        if (it != s.donations.end()) {
            Donation& d = it->second;
            if (d.status == "active" && d.deadlineAt == top.deadline && !seen.count(d.id)) {
                order.push_back(d.id);
                seen.insert(d.id);
                temp.push_back(top);
            }
        }
    }
    for (auto& item : temp) s.expiryHeap.push(item);
    return order;
}

// ---------- requests ----------

bool createRequest(AppState& s, Request& r, string& err) {
    refreshExpirations(s);
    r.urgencyReason = trim(r.urgencyReason);
    r.collectionPref = trim(r.collectionPref);
    r.notes = trim(r.notes);

    auto dit = s.donations.find(r.donationId);          // hash lookup
    if (dit == s.donations.end()) return (err = "Food listing not found."), false;
    Donation& d = dit->second;
    if (!donationRequestable(d))
        return (err = "This food is no longer available."), false;
    if (r.requestedQty <= 0)
        return (err = "Enter how many portions you need."), false;
    if (r.requestedQty > d.availableQty)
        return (err = "Only " + to_string(d.availableQty) + " portions remain available."), false;
    if (!isValidUrgency(r.urgency))
        return (err = "Choose a valid urgency level."), false;
    if (r.urgency != "normal" && r.urgencyReason.size() < 4)
        return (err = "Please explain why this request is urgent."), false;
    if (r.urgencyReason.size() > 300 || r.collectionPref.size() > 200 || r.notes.size() > 500)
        return (err = "Some request details are too long."), false;

    for (auto& pair : s.requests) {
        Request& other = pair.second;
        if (other.ngoId != r.ngoId || other.donationId != r.donationId) continue;
        if (other.status == "pending" || other.status == "accepted" ||
            other.status == "partially_accepted")
            return (err = "You already have an active request for this food."), false;
    }

    r.status = "pending";
    r.acceptedQty = 0;
    r.rejectionReason = "";
    r.createdAt = nowUnix();
    r.updatedAt = r.createdAt;
    long long id = dbInsertRequest(s.db, r);
    if (id < 0) return (err = "Could not submit the request."), false;
    r.id = (int)id;
    s.requests[r.id] = r;                    // request hash map
    return true;
}

vector<int> providerPriorityOrder(AppState& s, int providerId) {
    // Rebuild the provider's priority queue from pending records.
    priority_queue<Request, vector<Request>, RequestCmp> pq;
    for (auto& pair : s.requests) {
        Request& r = pair.second;
        if (r.status != "pending") continue;
        auto dit = s.donations.find(r.donationId);
        if (dit == s.donations.end() || dit->second.providerId != providerId) continue;
        pq.push(r);
    }
    vector<int> order;
    while (!pq.empty()) {
        order.push_back(pq.top().id);
        pq.pop();
    }
    return order;
}

bool acceptRequest(AppState& s, int requestId, int providerId, int quantity,
                   int& collectionId, string& err) {
    refreshExpirations(s);
    auto rit = s.requests.find(requestId);             // hash lookup
    if (rit == s.requests.end()) return (err = "Request not found."), false;
    Request& r = rit->second;
    auto dit = s.donations.find(r.donationId);         // hash lookup
    if (dit == s.donations.end() || dit->second.providerId != providerId)
        return (err = "Request not found."), false;
    Donation& d = dit->second;

    if (r.status != "pending")
        return (err = "This request is no longer pending."), false;
    if (!donationRequestable(d))
        return (err = "This food is no longer available for acceptance."), false;

    int remaining = r.requestedQty - r.acceptedQty;
    if (quantity <= 0) quantity = min(remaining, d.availableQty);
    if (quantity > d.availableQty)
        return (err = "Only " + to_string(d.availableQty) + " portions remain available."), false;
    if (quantity > remaining)
        return (err = "The request is for " + to_string(remaining) + " portions."), false;

    long long now = nowUnix();
    Donation nd = d;
    nd.availableQty -= quantity;
    nd.reservedQty += quantity;
    Request nr = r;
    nr.acceptedQty += quantity;
    nr.status = (nr.acceptedQty >= nr.requestedQty) ? "accepted" : "partially_accepted";
    nr.updatedAt = now;
    Collection nc;
    nc.requestId = r.id;
    nc.donationId = d.id;
    nc.providerId = providerId;
    nc.qty = quantity;
    nc.status = "pending";
    nc.createdAt = now;
    nc.updatedAt = now;

    dbExec(s.db, "BEGIN IMMEDIATE");
    bool ok = dbUpdateDonation(s.db, nd) && dbUpdateRequest(s.db, nr);
    long long cid = ok ? dbInsertCollection(s.db, nc) : -1;
    if (cid < 0) {
        dbExec(s.db, "ROLLBACK");
        return (err = "Could not accept the request."), false;
    }
    dbExec(s.db, "COMMIT");

    nc.id = (int)cid;
    s.donations[d.id] = nd;
    s.requests[r.id] = nr;
    s.collections[nc.id] = nc;                         // collection hash map
    s.collectionQueues[providerId].push(nc.id);        // provider FIFO enqueue
    collectionId = nc.id;
    return true;
}

bool rejectRequest(AppState& s, int requestId, int providerId, const string& reason, string& err) {
    refreshExpirations(s);
    auto rit = s.requests.find(requestId);
    if (rit == s.requests.end()) return (err = "Request not found."), false;
    Request& r = rit->second;
    auto dit = s.donations.find(r.donationId);
    if (dit == s.donations.end() || dit->second.providerId != providerId)
        return (err = "Request not found."), false;
    if (r.status != "pending") return (err = "This request is no longer pending."), false;

    Request nr = r;
    nr.status = "rejected";
    nr.rejectionReason = trim(reason);
    nr.updatedAt = nowUnix();
    if (!dbUpdateRequest(s.db, nr)) return (err = "Could not reject the request."), false;
    s.requests[nr.id] = nr;
    return true;
}

bool cancelRequestByNgo(AppState& s, int requestId, int ngoId, string& err) {
    refreshExpirations(s);
    auto rit = s.requests.find(requestId);
    if (rit == s.requests.end() || rit->second.ngoId != ngoId)
        return (err = "Request not found."), false;
    Request& r = rit->second;
    if (r.status != "pending")
        return (err = "Only pending requests can be cancelled."), false;
    Request nr = r;
    nr.status = "cancelled";
    nr.updatedAt = nowUnix();
    if (!dbUpdateRequest(s.db, nr)) return (err = "Could not cancel the request."), false;
    s.requests[nr.id] = nr;
    return true;
}

bool acceptNextPriority(AppState& s, int providerId, int& collectionId, string& err) {
    refreshExpirations(s);
    priority_queue<Request, vector<Request>, RequestCmp> pq;
    for (auto& pair : s.requests) {
        Request& r = pair.second;
        if (r.status != "pending") continue;
        auto dit = s.donations.find(r.donationId);
        if (dit == s.donations.end() || dit->second.providerId != providerId) continue;
        pq.push(r);
    }
    while (!pq.empty()) {
        Request candidate = pq.top();
        pq.pop();
        auto rit = s.requests.find(candidate.id);
        if (rit == s.requests.end() || rit->second.status != "pending") continue;
        auto dit = s.donations.find(candidate.donationId);
        if (dit == s.donations.end() || dit->second.providerId != providerId) continue;
        Donation& d = dit->second;
        if (!donationRequestable(d)) continue;         // skip, keep other records
        int qty = min(candidate.requestedQty, d.availableQty);
        if (qty <= 0) continue;
        return acceptRequest(s, candidate.id, providerId, qty, collectionId, err);
    }
    err = "No pending requests can be fulfilled right now.";
    return false;
}

// ---------- collections (FIFO) ----------

vector<int> providerFifoOrder(AppState& s, int providerId) {
    // Clean stale ids and return the live queue in FIFO order.
    vector<int> order;
    queue<int> fresh;
    queue<int>& q = s.collectionQueues[providerId];
    while (!q.empty()) {
        int cid = q.front();
        q.pop();
        auto cit = s.collections.find(cid);
        if (cit == s.collections.end() || cit->second.status != "pending") continue;
        auto dit = s.donations.find(cit->second.donationId);
        if (dit == s.donations.end() || dit->second.status != "active") continue;
        order.push_back(cid);
        fresh.push(cid);
    }
    s.collectionQueues[providerId] = fresh;
    return order;
}

bool completeCollection(AppState& s, int collectionId, int providerId, string& err) {
    refreshExpirations(s);
    auto cit = s.collections.find(collectionId);
    if (cit == s.collections.end() || cit->second.providerId != providerId)
        return (err = "Collection not found."), false;
    Collection& c = cit->second;
    if (c.status != "pending")
        return (err = "This collection is already processed."), false;

    vector<int> fifo = providerFifoOrder(s, providerId);
    if (fifo.empty() || fifo.front() != c.id)
        return (err = "Please complete the earlier collection first."), false;

    auto dit = s.donations.find(c.donationId);
    if (dit == s.donations.end() || dit->second.status != "active")
        return (err = "This food can no longer be collected."), false;
    Donation& d = dit->second;
    if (d.deadlineAt <= nowUnix())
        return (err = "The collection deadline has passed."), false;
    if (d.reservedQty < c.qty)
        return (err = "The reserved portions are inconsistent."), false;

    auto rit = s.requests.find(c.requestId);
    if (rit == s.requests.end()) return (err = "Related request missing."), false;

    long long now = nowUnix();
    Donation nd = d;
    nd.reservedQty -= c.qty;
    nd.completedQty += c.qty;
    if (nd.availableQty == 0 && nd.reservedQty == 0) nd.status = "completed";
    Request nr = rit->second;
    nr.status = "completed";
    nr.updatedAt = now;
    Collection nc = c;
    nc.status = "completed";
    nc.completedAt = now;
    nc.updatedAt = now;

    dbExec(s.db, "BEGIN IMMEDIATE");
    bool ok = dbUpdateDonation(s.db, nd) && dbUpdateRequest(s.db, nr) &&
              dbUpdateCollection(s.db, nc);
    if (!ok) {
        dbExec(s.db, "ROLLBACK");
        return (err = "Could not complete the collection."), false;
    }
    dbExec(s.db, "COMMIT");

    s.donations[nd.id] = nd;
    s.requests[nr.id] = nr;
    s.collections[nc.id] = nc;
    appendHistory(s, nc);                              // linked list append
    auto& q = s.collectionQueues[providerId];
    if (!q.empty() && q.front() == nc.id) q.pop();
    return true;
}

bool cancelCollection(AppState& s, int collectionId, int providerId,
                      const string& reason, string& err) {
    refreshExpirations(s);
    auto cit = s.collections.find(collectionId);
    if (cit == s.collections.end() || cit->second.providerId != providerId)
        return (err = "Collection not found."), false;
    Collection& c = cit->second;
    if (c.status != "pending")
        return (err = "This collection is already processed."), false;

    auto dit = s.donations.find(c.donationId);
    if (dit == s.donations.end() || dit->second.status != "active")
        return (err = "This collection can no longer be cancelled."), false;
    Donation& d = dit->second;
    if (d.deadlineAt <= nowUnix())
        return (err = "The collection deadline has passed."), false;
    if (d.reservedQty < c.qty)
        return (err = "The reserved portions are inconsistent."), false;

    auto rit = s.requests.find(c.requestId);
    if (rit == s.requests.end()) return (err = "Related request missing."), false;

    long long now = nowUnix();
    Donation nd = d;
    nd.reservedQty -= c.qty;
    nd.availableQty += c.qty;                          // release back to available
    Request nr = rit->second;
    nr.status = "cancelled";
    nr.updatedAt = now;
    Collection nc = c;
    nc.status = "cancelled";
    nc.cancelReason = trim(reason);
    nc.updatedAt = now;

    dbExec(s.db, "BEGIN IMMEDIATE");
    bool ok = dbUpdateDonation(s.db, nd) && dbUpdateRequest(s.db, nr) &&
              dbUpdateCollection(s.db, nc);
    if (!ok) {
        dbExec(s.db, "ROLLBACK");
        return (err = "Could not cancel the collection."), false;
    }
    dbExec(s.db, "COMMIT");

    s.donations[nd.id] = nd;
    s.requests[nr.id] = nr;
    s.collections[nc.id] = nc;
    return true;
}

// ---------- history linked list ----------

void appendHistory(AppState& s, const Collection& c) {
    HistoryNode* node = new HistoryNode();
    node->collectionId = c.id;
    node->donationId = c.donationId;
    node->providerId = c.providerId;
    node->quantity = c.qty;
    node->completedAt = c.completedAt > 0 ? c.completedAt : nowUnix();
    node->reference = colRef(c.id);

    auto dit = s.donations.find(c.donationId);
    if (dit != s.donations.end()) node->foodName = dit->second.foodName;
    auto rit = s.requests.find(c.requestId);
    if (rit != s.requests.end()) node->ngoId = rit->second.ngoId;
    auto pit = s.users.find(c.providerId);
    if (pit != s.users.end()) node->providerName = pit->second.orgName;
    auto nit = s.users.find(node->ngoId);
    if (nit != s.users.end()) node->ngoName = nit->second.orgName;

    node->next = nullptr;
    if (s.historyTail) s.historyTail->next = node;
    else s.historyHead = node;
    s.historyTail = node;                              // O(1) append
}

void freeHistory(AppState& s) {
    HistoryNode* node = s.historyHead;
    while (node) {
        HistoryNode* next = node->next;
        delete node;
        node = next;
    }
    s.historyHead = nullptr;
    s.historyTail = nullptr;
}

// ---------- display helpers ----------

string donationDisplayStatus(const Donation& d) {
    if (d.status == "cancelled") return "cancelled";
    if (d.status == "expired") return "expired";
    if (d.status == "completed") return "completed";
    if (d.deadlineAt <= nowUnix()) return "expired";
    if (d.availableQty == 0 && d.reservedQty > 0) return "fully_reserved";
    if (d.availableQty == 0) return "exhausted";
    if (d.deadlineAt - nowUnix() <= 2 * 3600) return "expiring";
    return "available";
}

string requestDisplayStatus(const Request& r) {
    return r.status;
}
