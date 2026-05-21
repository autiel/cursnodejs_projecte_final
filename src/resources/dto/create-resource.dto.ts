import { IsIn, IsNotEmpty, IsString } from "class-validator";
import { RESOURCE_TYPES, type ResourceType } from "../resource.model";
import { RESOURCE_STATUS, type ResourceStatus } from "../resource.model";

export class CreateResourceDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsIn(RESOURCE_TYPES)
  type!: ResourceType;

  @IsIn(RESOURCE_STATUS)
  status?: ResourceStatus = "available";

  @IsString()
  @IsNotEmpty()
  location!: string;
}
