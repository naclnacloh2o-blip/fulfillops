import { Controller, Get } from "@nestjs/common";
import { Public } from "../auth/auth.decorators";
import { isCarrierMode } from "./carrier-mode";

@Controller("carrier-demo")
export class CarrierModeController {
  @Get("mode")
  @Public()
  getMode() {
    return { enabled: isCarrierMode() };
  }
}
