import mongoose from 'mongoose';

// Defence in depth against NoSQL operator injection. Request bodies are already parsed by strict
// zod schemas, but if a raw value ever reaches a query, sanitizeFilter wraps any `$`-prefixed key
// in $eq so `{ "$gt": "" }` is matched literally instead of being run as an operator.
mongoose.set('sanitizeFilter', true);
// Unknown paths in query filters are dropped rather than passed to MongoDB.
mongoose.set('strictQuery', true);

export async function connectDb(uri: string, options: mongoose.ConnectOptions = {}): Promise<typeof mongoose> {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000, ...options });
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}

export function dbIsReady(): boolean {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
