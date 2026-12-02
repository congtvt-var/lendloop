import type { GenericDatabaseReader, GenericDatabaseWriter } from "convex/server";
import type { DataModel } from "../../_generated/dataModel";
import type { ToolId, UserId } from "../../domain/ids";
import type { ToolCategory, ToolEntity } from "../../domain/types";
import type {
  ToolPatch,
  ToolReader,
  ToolRepository,
} from "../../application/ports";

type Reader = GenericDatabaseReader<DataModel>;
type Writer = GenericDatabaseWriter<DataModel>;

export class ConvexToolReader implements ToolReader {
  constructor(protected readonly db: Reader) {}

  async findById(toolId: ToolId): Promise<ToolEntity | null> {
    return await this.db.get(toolId);
  }

  async listAll(category?: ToolCategory): Promise<ToolEntity[]> {
    if (category) {
      return await this.db
        .query("tools")
        .withIndex("by_category", (q) => q.eq("category", category))
        .order("desc")
        .collect();
    }
    return await this.db.query("tools").order("desc").collect();
  }

  async listByOwner(ownerId: UserId): Promise<ToolEntity[]> {
    return await this.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
      .order("desc")
      .collect();
  }
}

export class ConvexToolRepository extends ConvexToolReader implements ToolRepository {
  constructor(private readonly writer: Writer) {
    super(writer);
  }

  async insert(data: Omit<ToolEntity, "_id">): Promise<ToolId> {
    return await this.writer.insert("tools", data);
  }

  async patch(toolId: ToolId, patch: ToolPatch): Promise<void> {
    await this.writer.patch(toolId, patch);
  }

  async delete(toolId: ToolId): Promise<void> {
    await this.writer.delete(toolId);
  }
}
