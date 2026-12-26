#pragma once
// MealConnect - core application state and business operations.
// Five data structures drive this file: hash maps, min-heap, priority queue,
// FIFO queues (one per provider) and a manually linked list of completions.

#include <string>
#include <vector>
#include <queue>
#include <unordered_map>
#include <sqlite3.h>

using namespace std;

struct User {
    int id = 0;
    string role;            // "provider" or "ngo"
    string orgName;
    string providerType;    // only for providers
    string contactPerson;
    string email;           // stored lower-case
    string phone;
    string address;
    string passwordHash;    // libsodium Argon2id string
    long long createdAt = 0;
};

struct Donation {
    int id = 0;
    int providerId = 0;
    string foodName;
    string category;        // cooked, bakery, packaged, produce, snacks, other
    int totalQty = 0;
    int availableQty = 0;
    int reservedQty = 0;    // accepted by provider but not collected yet
    int completedQty = 0;
    int expiredQty = 0;
    int cancelledQty = 0;
    long long prepAt = 0;
    long long deadlineAt = 0;
    string pickupAddress;
    string imagePath;       // "/uploads/xxx.jpg" or empty
    string description;
    string storage;
    string dietary;
    string allergens;
    string pickupNotes;
    string status = "active"; // active, completed, expired, cancelled
    long long createdAt = 0;
};

struct Request {
    int id = 0;
    int ngoId = 0;
    int donationId = 0;
    int requestedQty = 0;
    int acceptedQty = 0;
    string urgency;         // critical, high, normal
    string urgencyReason;
    string collectionPref;
    string notes;
    string status = "pending"; // pending, accepted, partially_accepted,
                               // rejected, cancelled, completed, expired
    string rejectionReason;
    long long createdAt = 0;
    long long updatedAt = 0;
};

struct Collection {
    int id = 0;
    int requestId = 0;
    int donationId = 0;
    int providerId = 0;
    int qty = 0;
    string status = "pending"; // pending, completed, cancelled, expired
    string cancelReason;
    long long createdAt = 0;
    long long updatedAt = 0;
    long long completedAt = 0;
};

// Singly linked list node. Completed distributions are appended in time order.
struct HistoryNode {
    int collectionId = 0;
    int donationId = 0;
    int providerId = 0;
    int ngoId = 0;
    int quantity = 0;
    long long completedAt = 0;
    string foodName;
    string providerName;
    string ngoName;
    string reference;       // COL-000123
    HistoryNode* next = nullptr;
};

// Min-heap entry: earliest collection deadline wins.
struct HeapItem {
    long long deadline = 0;
    int donationId = 0;
};

struct HeapCmp {
    bool operator()(const HeapItem& a, const HeapItem& b) const {
        if (a.deadline != b.deadline) return a.deadline > b.deadline; // smaller first
        return a.donationId > b.donationId;                           // tie-break
    }
};

// Priority comparator: critical > high > normal, then earlier submission,
// then smaller request id. Lower value = higher priority.
struct RequestCmp {
    bool operator()(const Request& a, const Request& b) const;
};

struct AppState {
    sqlite3* db = nullptr;

    // ----- plenty of hashing: exact-key record lookup -----
    unordered_map<int, User> users;
    unordered_map<string, int> emailToId;        // lower-case email -> user id
    unordered_map<int, Donation> donations;
    unordered_map<int, Request> requests;
    unordered_map<int, Collection> collections;

    // ----- min-heap of collection deadlines -----
    priority_queue<HeapItem, vector<HeapItem>, HeapCmp> expiryHeap;

    // ----- one FIFO queue of collection ids per provider -----
    unordered_map<int, queue<int>> collectionQueues;

    // ----- manual singly linked list of completed distributions -----
    HistoryNode* historyHead = nullptr;
    HistoryNode* historyTail = nullptr;
};

// helpers shared by backend files
long long nowUnix();
string donRef(int id);
string reqRef(int id);
string colRef(int id);
string urgencyName(int rank);
bool isValidCategory(const string& c);
bool isValidProviderType(const string& t);
bool isValidUrgency(const string& u);

// rebuild all in-memory structures from SQLite (startup / recovery)
void rebuildMemory(AppState& s);

// expire donations whose deadline has passed (uses the min-heap)
void refreshExpirations(AppState& s);

// users
bool registerUser(AppState& s, User& u, const string& password, string& err);
User* authenticateUser(AppState& s, const string& email, const string& password);
User* findUserById(AppState& s, int id);
User* findUserByEmail(AppState& s, const string& email);
bool updateUserProfile(AppState& s, int userId, User& updated, string& err);
bool changePassword(AppState& s, int userId, const string& currentPw,
                    const string& newPw, string& err);

// donations
bool createDonation(AppState& s, Donation& d, string& err);
bool updateDonation(AppState& s, int donationId, int userId, Donation& patch, string& err);
bool cancelDonation(AppState& s, int donationId, int userId, string& err);
vector<int> donationsByDeadline(AppState& s);   // valid heap order (active only)
bool donationRequestable(const Donation& d);

// requests
bool createRequest(AppState& s, Request& r, string& err);
vector<int> providerPriorityOrder(AppState& s, int providerId); // pending, PQ order
bool acceptRequest(AppState& s, int requestId, int providerId, int quantity,
                   int& collectionId, string& err);
bool rejectRequest(AppState& s, int requestId, int providerId, const string& reason, string& err);
bool cancelRequestByNgo(AppState& s, int requestId, int ngoId, string& err);
bool acceptNextPriority(AppState& s, int providerId, int& collectionId, string& err);

// collections
vector<int> providerFifoOrder(AppState& s, int providerId); // cleaned valid pending ids
bool completeCollection(AppState& s, int collectionId, int providerId, string& err);
bool cancelCollection(AppState& s, int collectionId, int providerId,
                      const string& reason, string& err);

// history linked list
void appendHistory(AppState& s, const Collection& c);
void freeHistory(AppState& s);

// display helpers used by the JSON layer
string donationDisplayStatus(const Donation& d);
string requestDisplayStatus(const Request& r);
