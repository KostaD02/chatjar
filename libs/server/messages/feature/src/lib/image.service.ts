import { Injectable, StreamableFile } from '@nestjs/common';

import {
  ActorRef,
  ExceptionStatusKeys,
  IMAGE_LIMITS,
  ImageContent,
  MessageExceptionKeys,
} from '@chatjar/infra';

import {
  EncryptionService,
  ExceptionService,
} from '@chatjar/server/infra/core';
import { RateLimitService } from '@chatjar/server/infra/data-access';

import { FileRepository } from '@chatjar/server/files/domain';

import { readImage } from './read-image';

const IMAGES_PER_MINUTE = 20;

@Injectable()
export class ImageService {
  constructor(
    private readonly fileRepository: FileRepository,
    private readonly rateLimitService: RateLimitService,
    private readonly encryptionService: EncryptionService,
    private readonly exceptionService: ExceptionService,
  ) {}

  async check(
    author: ActorRef,
    data: Buffer,
  ): Promise<Omit<ImageContent, 'text'>> {
    if (author.kind === 'guest') {
      this.exceptionService.throw(
        ExceptionStatusKeys.Forbidden,
        'Guests cannot send images',
        [MessageExceptionKeys.ImagesNeedAccount],
      );
    }

    await this.assertWithinLimit(author);

    const image =
      readImage(data) ??
      this.exceptionService.throw(
        ExceptionStatusKeys.UnsupportedMediaType,
        'Only PNG, JPEG, WebP and GIF images are supported',
        [ExceptionStatusKeys.UnsupportedMediaType],
      );

    if (Math.max(image.width, image.height) > IMAGE_LIMITS.SIDE) {
      this.exceptionService.throw(
        ExceptionStatusKeys.PayloadTooLarge,
        `Images can have up to ${IMAGE_LIMITS.SIDE} pixels on each side`,
        [ExceptionStatusKeys.PayloadTooLarge],
      );
    }

    return image;
  }

  save(channelId: string, data: Buffer): Promise<string> {
    return this.fileRepository.create(
      channelId,
      this.encryptionService.encryptBytes(data),
    );
  }

  async open(
    id: string,
    { type }: Pick<ImageContent, 'type'>,
  ): Promise<StreamableFile> {
    const { encryptedData } =
      (await this.fileRepository.findById(id)) ?? this.throwNotFound();

    return new StreamableFile(
      this.encryptionService.decryptBytes(encryptedData),
      { type, disposition: 'inline' },
    );
  }

  delete(id: string): Promise<void> {
    return this.fileRepository.delete(id);
  }

  throwNotFound(): never {
    return this.exceptionService.throw(
      ExceptionStatusKeys.NotFound,
      'Image not found',
      [ExceptionStatusKeys.NotFound],
    );
  }

  private async assertWithinLimit({ id }: ActorRef): Promise<void> {
    const isAllowed = await this.rateLimitService.consume(
      `images:${id}`,
      IMAGES_PER_MINUTE,
      60,
    );

    if (!isAllowed) {
      this.exceptionService.throw(
        ExceptionStatusKeys.TooManyRequests,
        'You are sending images too fast',
        [ExceptionStatusKeys.TooManyRequests],
      );
    }
  }
}
