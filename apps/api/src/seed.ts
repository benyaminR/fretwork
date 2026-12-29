// Puts the test login, with the 16 ready-made exercises, into the database DATABASE_FILE names. Safe to run again: it
// never makes a second login, and gives the ready-made exercises only to a test login whose library is empty.
import { openDatabase } from "./database/database";
import { environment } from "./environment";
import { AuthError, authService } from "./features/auth/auth.service";
import { exercisesService } from "./features/exercises/exercises.service";

export const testLogin = { email: "test@fretwork.test", password: "fretwork123" };

const database = openDatabase(environment.databaseFile);
const auth = authService(database);
let isNew = true;
try {
  await auth.signUp(testLogin);
} catch (error) {
  if (!(error instanceof AuthError && error.problem === "emailTaken")) throw error;
  isNew = false;
}
// A test login seeded before the library existed gets the ready-made exercises now.
let gotExercises = false;
if (!isNew) {
  const { token } = await auth.signIn(testLogin);
  const exercises = exercisesService(database);
  const account = auth.accountOfToken(token)!;
  if (exercises.list(account.id).length === 0) {
    exercises.addReadyMade(account.id);
    gotExercises = true;
  }
  auth.signOut(token);
}
database.$client.close();
const login = isNew ? "was created with the ready-made exercises" : gotExercises ? "was already there and got the ready-made exercises" : "was already there";
console.log(`Seeded ${environment.databaseFile}: the test login ${testLogin.email} / ${testLogin.password} ${login}.`);
