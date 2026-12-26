// MealConnect - SQLite persistence layer implementation.
#include "database.h"
#include <cstdio>

static string colText(sqlite3_stmt* st, int col) {
    const unsigned char* t = sqlite3_column_text(st, col);
    return t ? string((const char*)t) : string();
}

static long long colLL(sqlite3_stmt* st, int col) {
    return (long long)sqlite3_column_int64(st, col);
}

static void bindText(sqlite3_stmt* st, int i, const string& v) {
    sqlite3_bind_text(st, i, v.c_str(), (int)v.size(), SQLITE_TRANSIENT);
}

bool dbExec(sqlite3* db, const string& sql) {
    char* err = nullptr;
    int rc = sqlite3_exec(db, sql.c_str(), nullptr, nullptr, &err);
    if (rc != SQLITE_OK) {
        fprintf(stderr, "[db] %s\n        %s\n", err ? err : "error", sql.c_str());
        sqlite3_free(err);
        return false;
    }
    return true;
}

bool dbOpen(const string& path, sqlite3*& db, string& err) {
    if (sqlite3_open(path.c_str(), &db) != SQLITE_OK) {
        err = "Could not open the local database.";
        return false;
    }
    sqlite3_busy_timeout(db, 4000);
    dbExec(db, "PRAGMA foreign_keys = ON;");
    dbExec(db, "PRAGMA journal_mode = WAL;");
    return true;
}

void dbInit(sqlite3* db) {
    dbExec(db, R"SQL(
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL CHECK (role IN ('provider','ngo')),
    org_name TEXT NOT NULL,
    provider_type TEXT NOT NULL DEFAULT '',
    contact_person TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS donations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_id INTEGER NOT NULL REFERENCES users(id),
    food_name TEXT NOT NULL,
    category TEXT NOT NULL,
    total_qty INTEGER NOT NULL,
    available_qty INTEGER NOT NULL,
    reserved_qty INTEGER NOT NULL DEFAULT 0,
    completed_qty INTEGER NOT NULL DEFAULT 0,
    expired_qty INTEGER NOT NULL DEFAULT 0,
    cancelled_qty INTEGER NOT NULL DEFAULT 0,
    prep_at INTEGER NOT NULL,
    deadline_at INTEGER NOT NULL,
    pickup_address TEXT NOT NULL,
    image_path TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    storage TEXT NOT NULL DEFAULT '',
    dietary TEXT NOT NULL DEFAULT '',
    allergens TEXT NOT NULL DEFAULT '',
    pickup_notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ngo_id INTEGER NOT NULL REFERENCES users(id),
    donation_id INTEGER NOT NULL REFERENCES donations(id),
    requested_qty INTEGER NOT NULL,
    accepted_qty INTEGER NOT NULL DEFAULT 0,
    urgency TEXT NOT NULL,
    urgency_reason TEXT NOT NULL DEFAULT '',
    collection_pref TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    rejection_reason TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL UNIQUE REFERENCES requests(id),
    donation_id INTEGER NOT NULL REFERENCES donations(id),
    provider_id INTEGER NOT NULL REFERENCES users(id),
    qty INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    cancel_reason TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    completed_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_donations_provider ON donations(provider_id);
CREATE INDEX IF NOT EXISTS idx_requests_donation ON requests(donation_id);
CREATE INDEX IF NOT EXISTS idx_requests_ngo ON requests(ngo_id);
CREATE INDEX IF NOT EXISTS idx_collections_provider ON collections(provider_id);
)SQL");
}

// ---------- users ----------

long long dbInsertUser(sqlite3* db, const User& u) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "INSERT INTO users (role, org_name, provider_type, contact_person, email, phone,"
        " address, password_hash, created_at) VALUES (?,?,?,?,?,?,?,?,?)";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return -1;
    bindText(st, 1, u.role);
    bindText(st, 2, u.orgName);
    bindText(st, 3, u.providerType);
    bindText(st, 4, u.contactPerson);
    bindText(st, 5, u.email);
    bindText(st, 6, u.phone);
    bindText(st, 7, u.address);
    bindText(st, 8, u.passwordHash);
    sqlite3_bind_int64(st, 9, u.createdAt);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE ? sqlite3_last_insert_rowid(db) : -1;
}

bool dbUpdateUser(sqlite3* db, const User& u) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "UPDATE users SET org_name=?, provider_type=?, contact_person=?, email=?, phone=?,"
        " address=?, password_hash=? WHERE id=?";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return false;
    bindText(st, 1, u.orgName);
    bindText(st, 2, u.providerType);
    bindText(st, 3, u.contactPerson);
    bindText(st, 4, u.email);
    bindText(st, 5, u.phone);
    bindText(st, 6, u.address);
    bindText(st, 7, u.passwordHash);
    sqlite3_bind_int(st, 8, u.id);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE;
}

// ---------- sessions ----------

bool dbCreateSession(sqlite3* db, const string& token, int userId, long long expiresAt) {
    sqlite3_stmt* st = nullptr;
    const char* sql = "INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return false;
    bindText(st, 1, token);
    sqlite3_bind_int(st, 2, userId);
    sqlite3_bind_int64(st, 3, expiresAt);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE;
}

int dbSessionUser(sqlite3* db, const string& token) {
    if (token.empty()) return -1;
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "SELECT user_id FROM sessions WHERE token=? AND expires_at>?";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return -1;
    bindText(st, 1, token);
    sqlite3_bind_int64(st, 2, nowUnix());
    int userId = -1;
    if (sqlite3_step(st) == SQLITE_ROW) userId = sqlite3_column_int(st, 0);
    sqlite3_finalize(st);
    return userId;
}

void dbDeleteSession(sqlite3* db, const string& token) {
    sqlite3_stmt* st = nullptr;
    if (sqlite3_prepare_v2(db, "DELETE FROM sessions WHERE token=?", -1, &st, nullptr) == SQLITE_OK) {
        bindText(st, 1, token);
        sqlite3_step(st);
        sqlite3_finalize(st);
    }
}

void dbPurgeExpiredSessions(sqlite3* db) {
    sqlite3_stmt* st = nullptr;
    if (sqlite3_prepare_v2(db, "DELETE FROM sessions WHERE expires_at<=?", -1, &st, nullptr) == SQLITE_OK) {
        sqlite3_bind_int64(st, 1, nowUnix());
        sqlite3_step(st);
        sqlite3_finalize(st);
    }
}

// ---------- donations ----------

long long dbInsertDonation(sqlite3* db, const Donation& d) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "INSERT INTO donations (provider_id, food_name, category, total_qty, available_qty,"
        " reserved_qty, completed_qty, expired_qty, cancelled_qty, prep_at, deadline_at,"
        " pickup_address, image_path, description, storage, dietary, allergens, pickup_notes,"
        " status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return -1;
    sqlite3_bind_int(st, 1, d.providerId);
    bindText(st, 2, d.foodName);
    bindText(st, 3, d.category);
    sqlite3_bind_int(st, 4, d.totalQty);
    sqlite3_bind_int(st, 5, d.availableQty);
    sqlite3_bind_int(st, 6, d.reservedQty);
    sqlite3_bind_int(st, 7, d.completedQty);
    sqlite3_bind_int(st, 8, d.expiredQty);
    sqlite3_bind_int(st, 9, d.cancelledQty);
    sqlite3_bind_int64(st, 10, d.prepAt);
    sqlite3_bind_int64(st, 11, d.deadlineAt);
    bindText(st, 12, d.pickupAddress);
    bindText(st, 13, d.imagePath);
    bindText(st, 14, d.description);
    bindText(st, 15, d.storage);
    bindText(st, 16, d.dietary);
    bindText(st, 17, d.allergens);
    bindText(st, 18, d.pickupNotes);
    bindText(st, 19, d.status);
    sqlite3_bind_int64(st, 20, d.createdAt);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE ? sqlite3_last_insert_rowid(db) : -1;
}

bool dbUpdateDonation(sqlite3* db, const Donation& d) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "UPDATE donations SET food_name=?, category=?, total_qty=?, available_qty=?,"
        " reserved_qty=?, completed_qty=?, expired_qty=?, cancelled_qty=?, prep_at=?,"
        " deadline_at=?, pickup_address=?, image_path=?, description=?, storage=?, dietary=?,"
        " allergens=?, pickup_notes=?, status=? WHERE id=?";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return false;
    bindText(st, 1, d.foodName);
    bindText(st, 2, d.category);
    sqlite3_bind_int(st, 3, d.totalQty);
    sqlite3_bind_int(st, 4, d.availableQty);
    sqlite3_bind_int(st, 5, d.reservedQty);
    sqlite3_bind_int(st, 6, d.completedQty);
    sqlite3_bind_int(st, 7, d.expiredQty);
    sqlite3_bind_int(st, 8, d.cancelledQty);
    sqlite3_bind_int64(st, 9, d.prepAt);
    sqlite3_bind_int64(st, 10, d.deadlineAt);
    bindText(st, 11, d.pickupAddress);
    bindText(st, 12, d.imagePath);
    bindText(st, 13, d.description);
    bindText(st, 14, d.storage);
    bindText(st, 15, d.dietary);
    bindText(st, 16, d.allergens);
    bindText(st, 17, d.pickupNotes);
    bindText(st, 18, d.status);
    sqlite3_bind_int(st, 19, d.id);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE;
}

// ---------- requests ----------

long long dbInsertRequest(sqlite3* db, const Request& r) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "INSERT INTO requests (ngo_id, donation_id, requested_qty, accepted_qty, urgency,"
        " urgency_reason, collection_pref, notes, status, rejection_reason, created_at,"
        " updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return -1;
    sqlite3_bind_int(st, 1, r.ngoId);
    sqlite3_bind_int(st, 2, r.donationId);
    sqlite3_bind_int(st, 3, r.requestedQty);
    sqlite3_bind_int(st, 4, r.acceptedQty);
    bindText(st, 5, r.urgency);
    bindText(st, 6, r.urgencyReason);
    bindText(st, 7, r.collectionPref);
    bindText(st, 8, r.notes);
    bindText(st, 9, r.status);
    bindText(st, 10, r.rejectionReason);
    sqlite3_bind_int64(st, 11, r.createdAt);
    sqlite3_bind_int64(st, 12, r.updatedAt);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE ? sqlite3_last_insert_rowid(db) : -1;
}

bool dbUpdateRequest(sqlite3* db, const Request& r) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "UPDATE requests SET requested_qty=?, accepted_qty=?, urgency=?, urgency_reason=?,"
        " collection_pref=?, notes=?, status=?, rejection_reason=?, updated_at=? WHERE id=?";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return false;
    sqlite3_bind_int(st, 1, r.requestedQty);
    sqlite3_bind_int(st, 2, r.acceptedQty);
    bindText(st, 3, r.urgency);
    bindText(st, 4, r.urgencyReason);
    bindText(st, 5, r.collectionPref);
    bindText(st, 6, r.notes);
    bindText(st, 7, r.status);
    bindText(st, 8, r.rejectionReason);
    sqlite3_bind_int64(st, 9, r.updatedAt);
    sqlite3_bind_int(st, 10, r.id);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE;
}

// ---------- collections ----------

long long dbInsertCollection(sqlite3* db, const Collection& c) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "INSERT INTO collections (request_id, donation_id, provider_id, qty, status,"
        " cancel_reason, created_at, updated_at, completed_at) VALUES (?,?,?,?,?,?,?,?,?)";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return -1;
    sqlite3_bind_int(st, 1, c.requestId);
    sqlite3_bind_int(st, 2, c.donationId);
    sqlite3_bind_int(st, 3, c.providerId);
    sqlite3_bind_int(st, 4, c.qty);
    bindText(st, 5, c.status);
    bindText(st, 6, c.cancelReason);
    sqlite3_bind_int64(st, 7, c.createdAt);
    sqlite3_bind_int64(st, 8, c.updatedAt);
    sqlite3_bind_int64(st, 9, c.completedAt);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE ? sqlite3_last_insert_rowid(db) : -1;
}

bool dbUpdateCollection(sqlite3* db, const Collection& c) {
    sqlite3_stmt* st = nullptr;
    const char* sql =
        "UPDATE collections SET qty=?, status=?, cancel_reason=?, updated_at=?,"
        " completed_at=? WHERE id=?";
    if (sqlite3_prepare_v2(db, sql, -1, &st, nullptr) != SQLITE_OK) return false;
    sqlite3_bind_int(st, 1, c.qty);
    bindText(st, 2, c.status);
    bindText(st, 3, c.cancelReason);
    sqlite3_bind_int64(st, 4, c.updatedAt);
    sqlite3_bind_int64(st, 5, c.completedAt);
    sqlite3_bind_int(st, 6, c.id);
    int rc = sqlite3_step(st);
    sqlite3_finalize(st);
    return rc == SQLITE_DONE;
}

// ---------- load everything on startup ----------

void dbLoadAll(AppState& s) {
    s.users.clear();
    s.emailToId.clear();
    s.donations.clear();
    s.requests.clear();
    s.collections.clear();
    s.collectionQueues.clear();
    while (!s.expiryHeap.empty()) s.expiryHeap.pop();
    freeHistory(s);

    sqlite3_stmt* st = nullptr;

    if (sqlite3_prepare_v2(s.db,
            "SELECT id, role, org_name, provider_type, contact_person, email, phone,"
            " address, password_hash, created_at FROM users",
            -1, &st, nullptr) == SQLITE_OK) {
        while (sqlite3_step(st) == SQLITE_ROW) {
            User u;
            u.id = sqlite3_column_int(st, 0);
            u.role = colText(st, 1);
            u.orgName = colText(st, 2);
            u.providerType = colText(st, 3);
            u.contactPerson = colText(st, 4);
            u.email = colText(st, 5);
            u.phone = colText(st, 6);
            u.address = colText(st, 7);
            u.passwordHash = colText(st, 8);
            u.createdAt = colLL(st, 9);
            s.emailToId[u.email] = u.id;
            s.users[u.id] = u;
        }
        sqlite3_finalize(st);
    }

    if (sqlite3_prepare_v2(s.db,
            "SELECT id, provider_id, food_name, category, total_qty, available_qty,"
            " reserved_qty, completed_qty, expired_qty, cancelled_qty, prep_at, deadline_at,"
            " pickup_address, image_path, description, storage, dietary, allergens,"
            " pickup_notes, status, created_at FROM donations",
            -1, &st, nullptr) == SQLITE_OK) {
        while (sqlite3_step(st) == SQLITE_ROW) {
            Donation d;
            d.id = sqlite3_column_int(st, 0);
            d.providerId = sqlite3_column_int(st, 1);
            d.foodName = colText(st, 2);
            d.category = colText(st, 3);
            d.totalQty = sqlite3_column_int(st, 4);
            d.availableQty = sqlite3_column_int(st, 5);
            d.reservedQty = sqlite3_column_int(st, 6);
            d.completedQty = sqlite3_column_int(st, 7);
            d.expiredQty = sqlite3_column_int(st, 8);
            d.cancelledQty = sqlite3_column_int(st, 9);
            d.prepAt = colLL(st, 10);
            d.deadlineAt = colLL(st, 11);
            d.pickupAddress = colText(st, 12);
            d.imagePath = colText(st, 13);
            d.description = colText(st, 14);
            d.storage = colText(st, 15);
            d.dietary = colText(st, 16);
            d.allergens = colText(st, 17);
            d.pickupNotes = colText(st, 18);
            d.status = colText(st, 19);
            d.createdAt = colLL(st, 20);
            s.donations[d.id] = d;
            if (d.status == "active") s.expiryHeap.push({d.deadlineAt, d.id});
        }
        sqlite3_finalize(st);
    }

    if (sqlite3_prepare_v2(s.db,
            "SELECT id, ngo_id, donation_id, requested_qty, accepted_qty, urgency,"
            " urgency_reason, collection_pref, notes, status, rejection_reason, created_at,"
            " updated_at FROM requests",
            -1, &st, nullptr) == SQLITE_OK) {
        while (sqlite3_step(st) == SQLITE_ROW) {
            Request r;
            r.id = sqlite3_column_int(st, 0);
            r.ngoId = sqlite3_column_int(st, 1);
            r.donationId = sqlite3_column_int(st, 2);
            r.requestedQty = sqlite3_column_int(st, 3);
            r.acceptedQty = sqlite3_column_int(st, 4);
            r.urgency = colText(st, 5);
            r.urgencyReason = colText(st, 6);
            r.collectionPref = colText(st, 7);
            r.notes = colText(st, 8);
            r.status = colText(st, 9);
            r.rejectionReason = colText(st, 10);
            r.createdAt = colLL(st, 11);
            r.updatedAt = colLL(st, 12);
            s.requests[r.id] = r;
        }
        sqlite3_finalize(st);
    }

    if (sqlite3_prepare_v2(s.db,
            "SELECT id, request_id, donation_id, provider_id, qty, status, cancel_reason,"
            " created_at, updated_at, completed_at FROM collections",
            -1, &st, nullptr) == SQLITE_OK) {
        while (sqlite3_step(st) == SQLITE_ROW) {
            Collection c;
            c.id = sqlite3_column_int(st, 0);
            c.requestId = sqlite3_column_int(st, 1);
            c.donationId = sqlite3_column_int(st, 2);
            c.providerId = sqlite3_column_int(st, 3);
            c.qty = sqlite3_column_int(st, 4);
            c.status = colText(st, 5);
            c.cancelReason = colText(st, 6);
            c.createdAt = colLL(st, 7);
            c.updatedAt = colLL(st, 8);
            c.completedAt = colLL(st, 9);
            s.collections[c.id] = c;
            if (c.status == "pending") s.collectionQueues[c.providerId].push(c.id);
        }
        sqlite3_finalize(st);
    }

    // rebuild the singly linked list of completed distributions
    if (sqlite3_prepare_v2(s.db,
            "SELECT c.id, c.donation_id, c.provider_id, r.ngo_id, c.qty, c.completed_at,"
            " d.food_name, pu.org_name, nu.org_name FROM collections c"
            " JOIN requests r ON r.id = c.request_id"
            " JOIN donations d ON d.id = c.donation_id"
            " JOIN users pu ON pu.id = c.provider_id"
            " JOIN users nu ON nu.id = r.ngo_id"
            " WHERE c.status='completed' ORDER BY c.completed_at ASC, c.id ASC",
            -1, &st, nullptr) == SQLITE_OK) {
        while (sqlite3_step(st) == SQLITE_ROW) {
            HistoryNode* node = new HistoryNode();
            node->collectionId = sqlite3_column_int(st, 0);
            node->donationId = sqlite3_column_int(st, 1);
            node->providerId = sqlite3_column_int(st, 2);
            node->ngoId = sqlite3_column_int(st, 3);
            node->quantity = sqlite3_column_int(st, 4);
            node->completedAt = colLL(st, 5);
            node->foodName = colText(st, 6);
            node->providerName = colText(st, 7);
            node->ngoName = colText(st, 8);
            node->reference = colRef(node->collectionId);
            node->next = nullptr;
            if (s.historyTail) s.historyTail->next = node;
            else s.historyHead = node;
            s.historyTail = node;
        }
        sqlite3_finalize(st);
    }
}
