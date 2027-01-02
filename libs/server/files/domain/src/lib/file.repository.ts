import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';

import { Model } from 'mongoose';

import { FileDocument, FileEntity } from './file.schema';

@Injectable()
export class FileRepository {
  constructor(
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileEntity>,
  ) {}

  async create(channelId: string, encryptedData: Buffer): Promise<string> {
    const { id } = await this.fileModel.create({ channelId, encryptedData });

    return id;
  }

  findById(id: string): Promise<FileDocument | null> {
    return this.fileModel.findById(id).exec();
  }

  async copy(id: string, copyId: string): Promise<void> {
    const file = await this.findById(id);

    if (file) {
      await this.fileModel.create({
        _id: copyId,
        encryptedData: file.encryptedData,
      });
    }
  }

  async delete(id: string): Promise<void> {
    await this.fileModel.deleteOne({ _id: id }).exec();
  }

  async deleteByChannel(channelId: string): Promise<void> {
    await this.fileModel.deleteMany({ channelId }).exec();
  }
}
