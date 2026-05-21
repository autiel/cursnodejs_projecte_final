import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Resource } from "./resource.model";
import { User } from "../users/user.model";
import { Repository, FindOptionsWhere } from "typeorm";
import { InjectRepository } from "@nestjs/typeorm";
import type { FindResourcesQueryDto } from "./dto/find-resources-query.dto";
import type { CreateResourceDto } from "./dto/create-resource.dto";
import type { UpdateResourceDto } from "./dto/update-resource.dto";
import { AssignResourceDto } from "./dto/assign-resource.dto";

@Injectable()
export class ResourcesService {
  constructor(
    @InjectRepository(Resource)
    private readonly resourcesRepository: Repository<Resource>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findAll(query: FindResourcesQueryDto): Promise<Resource[]> {
    const { status, type } = query;
    const assignedToUserIdRaw = (
      query as unknown as { assignedToUserId?: string | number }
    ).assignedToUserId;
    const where: FindOptionsWhere<Resource> = {};

    if (status !== undefined) {
      where.status = status;
    }

    if (type !== undefined) {
      where.type = type;
    }

    if (assignedToUserIdRaw !== undefined) {
      const parsed = Number(assignedToUserIdRaw);
      if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
        throw new BadRequestException(
          "assignedToUserId ha de ser un nombre vàlid",
        );
      }
      where.assignedToUserId = parsed;
    }

    return this.resourcesRepository.find({ where });
  }

  async findOne(id: number): Promise<Resource> {
    const resource = await this.resourcesRepository.findOneBy({ id });
    if (!resource) {
      throw new NotFoundException(`Resource amb id ${id} no trobat`);
    }
    return resource;
  }

  create(createResourceDto: CreateResourceDto): Promise<Resource> {
    const newResource = this.resourcesRepository.create({
      name: createResourceDto.name,
      type: createResourceDto.type,
      status: createResourceDto.status,
      location: createResourceDto.location,
      createdAt: new Date().toISOString(),
      assignedToUserId: null,
    });
    return this.resourcesRepository.save(newResource);
  }

  async update(
    id: number,
    updateResourceDto: UpdateResourceDto,
  ): Promise<Resource> {
    const resource = await this.findOne(id);
    const {
      name = resource.name,
      type = resource.type,
      status = resource.status,
      location = resource.location,
      assignedToUserId = resource.assignedToUserId, // Afegit per permetre actualitzar l'assignació d'usuari
    } = updateResourceDto;
    return this.resourcesRepository.save({
      ...resource,
      name,
      type,
      status,
      location,
      assignedToUserId,
    });
    /*
    return this.update(id, updateResourceDto); // Una altra manera
    */
  }

  async remove(id: number): Promise<Resource> {
    const resource = await this.findOne(id);
    return this.resourcesRepository.remove(resource);
  }
  // Falta procedimiento async assign (id: number, userId: number): Promise<Resource> {

  async assign(
    id: number,
    assignResourceDTO: AssignResourceDto,
  ): Promise<Resource> {
    const resource = await this.findOne(id);
    const user = await this.usersRepository.findOneBy({
      id: assignResourceDTO.userId,
    });
    if (!user) {
      throw new NotFoundException(
        `Usuari amb id ${assignResourceDTO.userId} no trobat`,
      );
    }

    if (resource.status === "assigned") {
      throw new BadRequestException(`Recurs amb id ${id} ja està assignat`);
    }
    const assignedResource = this.resourcesRepository.create({
      ...resource,
      assignedToUserId: user.id,
      status: "assigned",
    });
    return this.resourcesRepository.save(assignedResource);
  }
  async release(id: number): Promise<Resource> {
    const resource = await this.findOne(id);
    if (resource.status === "available") {
      throw new BadRequestException(
        `Recurs amb id ${id} ja està disponible. No el podem alliberar`,
      );
    }
    const releasedResource = this.resourcesRepository.create({
      ...resource,
      assignedToUserId: null,
      status: "available",
    });
    return this.resourcesRepository.save(releasedResource);
  }
}
