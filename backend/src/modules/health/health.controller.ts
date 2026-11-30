import {
  Controller,
  Get,
  Logger,
} from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { Public } from "../auth/auth.decorators";
import { apiError } from "../auth/api-error";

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
      throw apiError(503, "DATABASE_UNAVAILABLE", "Cơ sở dữ liệu chưa sẵn sàng.");
    }
  }
}
