import { SetMetadata } from "@nestjs/common";
import { AUTH_PUBLIC_KEY, AUTH_ROLES_KEY } from "./auth.constants";
import { USER_ROLES, UserRole } from "./auth.types";

export function Authenticated(): MethodDecorator & ClassDecorator {
  return SetMetadata(AUTH_ROLES_KEY, [...USER_ROLES]);
}
export function Public(): MethodDecorator & ClassDecorator {
  return SetMetadata(AUTH_PUBLIC_KEY, true);
}
export function Authorized(
  ...roles: UserRole[]
): MethodDecorator & ClassDecorator {
  return SetMetadata(AUTH_ROLES_KEY, roles);
}
export function ProtectedWrite(
  ...roles: UserRole[]
): MethodDecorator & ClassDecorator {
  return SetMetadata(AUTH_ROLES_KEY, roles);
}
