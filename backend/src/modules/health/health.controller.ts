import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Public } from "../auth/auth.decorators";

@Controller("health")
@Public()
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(private readonly database: DatabaseService) {}

  @Get()
  checkBackend(): { status: "ok" } {
    return { status: "ok" };
  }

  @Get("database")
  async checkDatabase(): Promise<{ status: "ok" }> {
    try {
      await this.database.checkConnection();
      return { status: "ok" };
    } catch {
      this.logger.warn("Không thể kết nối database; kiểm tra cấu hình và PostgreSQL.");
      throw new ServiceUnavailableException("Database is unavailable");
    }
  }
}
