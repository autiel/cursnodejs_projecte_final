import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import "dotenv/config";
import OpenAI from "openai";
import { Repository } from "typeorm";
import type { CreateUserDto } from "./dto/create-user.dto";
import type { FindUsersQueryDto } from "./dto/find-users-query.dto";
import type { UpdateUserDto } from "./dto/update-user.dto";
import { User } from "./user.model";
import type { Resource } from "../resources/resource.model";
import type { FindResourcesQueryDto } from "../resources/dto/find-resources-query.dto";
import { ResourcesService } from "../resources/resources.service";
import { ParseResourceAssignmentDto } from "./dto/parse-resource-assignment.dto";

type ResourceAssignmentIds = {
  userId: number;
  resourceId: number;
};

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly resourcesService: ResourcesService,
  ) {}

  private client?: OpenAI;
  private readonly model = process.env.OPENAI_MODEL ?? "gpt-4-mini";

  findAll(query: FindUsersQueryDto): Promise<User[]> {
    const { active, role } = query;
    const where: Partial<User> = {};

    if (active !== undefined) {
      where.active = active;
    }

    if (role !== undefined) {
      where.role = role;
    }
    return this.usersRepository.find({ where });
  }

  async findOne(id: number): Promise<User> {
    const user = await this.usersRepository.findOneBy({ id });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }
    return user;
  }

  create(createUserDto: CreateUserDto): Promise<User> {
    const newUser = this.usersRepository.create({
      name: createUserDto.name,
      email: createUserDto.email,
      role: createUserDto.role,
      active: true,
      createdAt: new Date().toISOString(),
    });
    return this.usersRepository.save(newUser);
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);
    const {
      name = user.name,
      email = user.email,
      role = user.role,
      active = user.active,
    } = updateUserDto;
    return this.usersRepository.save({ ...user, name, email, role, active });
    /*
    return this.update(id, updateUserDto); // Una altra manera
    */
  }

  async remove(id: number): Promise<User> {
    // Eliminar recursos assignats a l'usuari abans d'eliminar-lo
    const resources = await this.resourcesService.findAll({
      assignedToUserId: id,
    });
    for (const resource of resources) {
      await this.resourcesService.release(resource.id);
    }
    const user = await this.findOne(id);
    return this.usersRepository.remove(user);
  }

  private getClient(): OpenAI {
    if (!process.env.OPENAI_API_KEY) {
      throw new InternalServerErrorException(
        "OPENAI_API_KEY No està configurada a arxiu .env",
      );
    }
    this.client ??= new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    return this.client;
  }

  async parseResourceAssignment(
    parseResourceAssignmentDto: ParseResourceAssignmentDto,
  ): Promise<Resource> {
    const response = await this.getClient().responses.create({
      model: this.model,
      input: [
        {
          role: "system",
          content:
            "Extract resource assignment ids from the user command. Return only JSON with userId and resourceId",
        },
        {
          role: "user",
          content: parseResourceAssignmentDto.command,
        },
      ],
    });
    const parsedAssignment = this.parseAssignmentJson(response.output_text);
    if ("error" in parsedAssignment) {
      throw new BadRequestException("userId and resourceId are required");
    }
    return this.resourcesService.assign(parsedAssignment.resourceId, {
      userId: parsedAssignment.userId,
    });
  }

  private parseAssignmentJson(
    outputText: string,
  ): ResourceAssignmentIds | { error: string } {
    const jsonMatch = outputText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new BadRequestException("OpenAI did not return valid JSON");
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch {
      throw new BadRequestException("OpenAI did not return valid JSON");
    }
    if (typeof parsed === "object" && parsed !== null && "error" in parsed) {
      return { error: String(parsed.error) };
    }
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("userId" in parsed) ||
      !("resourceId" in parsed) ||
      typeof parsed.userId !== "number" ||
      typeof parsed.resourceId !== "number"
    ) {
      throw new BadRequestException(
        "OpenAI did not return userId and resourceId",
      );
    }
    return {
      userId: parsed.userId,
      resourceId: parsed.resourceId,
    };
  }
}
