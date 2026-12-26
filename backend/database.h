#pragma once
// MealConnect - thin SQLite persistence layer.
// SQLite keeps the records; the C++ containers keep the live operations.

#include <sqlite3.h>
#include <string>
#include "mealconnect.h"

using namespace std;

// schema creation + startup loading
bool dbOpen(const string& path, sqlite3*& db, string& err);
void dbInit(sqlite3* db);
void dbLoadAll(AppState& s);

// users & sessions
long long dbInsertUser(sqlite3* db, const User& u);
bool dbUpdateUser(sqlite3* db, const User& u);
bool dbCreateSession(sqlite3* db, const string& token, int userId, long long expiresAt);
int dbSessionUser(sqlite3* db, const string& token);
void dbDeleteSession(sqlite3* db, const string& token);
void dbPurgeExpiredSessions(sqlite3* db);

// donations
long long dbInsertDonation(sqlite3* db, const Donation& d);
bool dbUpdateDonation(sqlite3* db, const Donation& d);

// requests
long long dbInsertRequest(sqlite3* db, const Request& r);
bool dbUpdateRequest(sqlite3* db, const Request& r);

// collections
long long dbInsertCollection(sqlite3* db, const Collection& c);
bool dbUpdateCollection(sqlite3* db, const Collection& c);

// small helpers
bool dbExec(sqlite3* db, const string& sql);
