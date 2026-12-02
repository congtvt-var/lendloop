import type { GenericDatabaseReader, GenericDatabaseWriter } from "convex/server";
import type { DataModel } from "../../_generated/dataModel";
import type { UserId } from "../../domain/ids";
import type { UserEntity } from "../../domain/types";
import type { UserPatch, UserReader, UserRepository } from "../../application/ports";

type Reader = GenericDatabaseReader<DataModel>;
type Writer = GenericDatabaseWriter<DataModel>;

export class ConvexUserReader implements UserReader {
  constructor(protected readonly db: Reader) {}

  async findByClerkId(clerkId: string): Promise<UserEntity | null> {
    return await this.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
      .unique();
  }

  async findById(userId: UserId): Promise<UserEntity | null> {
    return await this.db.get(userId);
  }

  async findByIds(userIds: UserId[]): Promise<UserEntity[]> {
    const docs = await Promise.all(userIds.map((id) => this.db.get(id)));
    return docs.filter((doc) => doc !== null);
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return await this.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
  }

  async listAll(): Promise<UserEntity[]> {
    return await this.db.query("users").collect();
  }
}

export class ConvexUserRepository extends ConvexUserReader implements UserRepository {
  constructor(private readonly writer: Writer) {
    super(writer);
  }

  async insert(data: Omit<UserEntity, "_id">): Promise<UserId> {
    return await this.writer.insert("users", data);
  }

  async patch(userId: UserId, patch: UserPatch): Promise<void> {
    await this.writer.patch(userId, patch);
  }
}
