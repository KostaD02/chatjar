import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { FileRepository } from './file.repository';
import { FileEntity, FileSchema } from './file.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: FileEntity.name, schema: FileSchema }]),
  ],
  providers: [FileRepository],
  exports: [FileRepository],
})
export class FilesDomainModule {}
