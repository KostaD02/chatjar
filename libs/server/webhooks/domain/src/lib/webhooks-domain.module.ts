import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { DeliveryRepository } from './delivery.repository';
import { DeliveryEntity, DeliverySchema } from './delivery.schema';
import { WebhookOutbox } from './webhook-outbox.service';
import { WebhookRepository } from './webhook.repository';
import { WebhookEntity, WebhookSchema } from './webhook.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: DeliveryEntity.name, schema: DeliverySchema },
      { name: WebhookEntity.name, schema: WebhookSchema },
    ]),
  ],
  providers: [DeliveryRepository, WebhookOutbox, WebhookRepository],
  exports: [DeliveryRepository, WebhookOutbox, WebhookRepository],
})
export class WebhooksDomainModule {}
