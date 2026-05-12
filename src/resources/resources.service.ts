import { Injectable, NotFoundException } from "@nestjs/common";
import { Resource } from "./resources.model";
import { Repository, FindOptionsWhere } from "typeorm";
import { InjectRepository } from "@nestjs/typeorm";
import type { FindResourcesQueryDto } from "./dto/find-resources-query.dto";
import type { CreateResourceDto } from "./dto/create-resource.dto";
import type { UpdateResourceDto } from "./dto/update-resource.dto";

@Injectable()
export class ResourcesService {
  constructor(
    @InjectRepository(Resource)
    private readonly resourcesRepository: Repository<Resource>,
  ) {}

  async findAll(query: FindResourcesQueryDto): Promise<Resource[]> {
    const { status, type } = query;
    const where: FindOptionsWhere<Resource> = {};

    if (status !== undefined) {
      where.status = status;
    }

    if (type !== undefined) {
      where.type = type;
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
}
