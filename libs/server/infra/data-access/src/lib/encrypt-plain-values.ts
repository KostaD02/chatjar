import { Model } from 'mongoose';

export async function encryptPlainValues<T>(
  { collection }: Model<T>,
  path: string,
  encryptedPath: string,
  encrypt: (value: unknown) => string,
): Promise<void> {
  const isPlain = { [path]: { $exists: true } };
  const documents = collection.find(isPlain, {
    projection: { value: `$${path}` },
  });

  for await (const { _id, value } of documents) {
    await collection.updateOne(
      { _id, ...isPlain },
      { $set: { [encryptedPath]: encrypt(value) }, $unset: { [path]: 1 } },
    );
  }
}
