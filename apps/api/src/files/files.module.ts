import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { FilesController } from "./files.controller";
import { FilesRepository } from "./files.repository";
import { FilesService } from "./files.service";
import { ProjectFilesController } from "./project-files.controller";
import { StorageModule } from "./storage/storage.module";
import { StoredFilesService } from "./stored-files.service";

@Module({
	imports: [ProjectsModule, UnitsModule, StorageModule],
	controllers: [ProjectFilesController, FilesController],
	providers: [FilesService, FilesRepository, StoredFilesService],
	exports: [StoredFilesService],
})
export class FilesModule {}
