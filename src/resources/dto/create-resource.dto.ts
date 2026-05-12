import { IsIn, IsNotEmpty, IsString } from "class-validator";
import { RESOURCE_TYPES, type ResourceType } from "../resources.model";
import { RESOURCE_STATUS, type ResourceStatus } from "../resources.model";

export class CreateResourceDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsIn(RESOURCE_TYPES)
  type!: ResourceType;

  @IsIn(RESOURCE_STATUS)
  status!: ResourceStatus;

  @IsString()
  @IsNotEmpty()
  location!: string;
}
