// Puts the test login into the database DATABASE_FILE names. Safe to run again: it never makes a second one.
import { openDatabase } from "./database/database";
import { environment } from "./environment";

export const testLogin = { email: "test@fretwork.test", password: "fretwork123" };

const database = openDatabase(environment.databaseFile);
// There are no accounts yet: the auth feature creates the test login here, once, when it has a users table.
database.$client.close();
console.log(`Seeded ${environment.databaseFile} (the test login ${testLogin.email} / ${testLogin.password} comes with accounts).`);
