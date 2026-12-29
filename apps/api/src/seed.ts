// Puts the test login into the database DATABASE_FILE names. Safe to run again: it never makes a second one.
import { openDatabase } from "./database/database";
import { environment } from "./environment";
import { AuthError, authService } from "./features/auth/auth.service";

export const testLogin = { email: "test@fretwork.test", password: "fretwork123" };

const database = openDatabase(environment.databaseFile);
let isNew = true;
try {
  await authService(database).signUp(testLogin.email, testLogin.password);
} catch (error) {
  if (!(error instanceof AuthError && error.problem === "emailTaken")) throw error;
  isNew = false;
}
database.$client.close();
console.log(`Seeded ${environment.databaseFile}: the test login ${testLogin.email} / ${testLogin.password} ${isNew ? "was created" : "was already there"}.`);
