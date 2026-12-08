import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ReportRepository } from './report.repository';
import { ReportEntity, ReportSchema } from './report.schema';
import { RestrictionRepository } from './restriction.repository';
import { RestrictionEntity, RestrictionSchema } from './restriction.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ReportEntity.name, schema: ReportSchema },
      { name: RestrictionEntity.name, schema: RestrictionSchema },
    ]),
  ],
  providers: [ReportRepository, RestrictionRepository],
  exports: [ReportRepository, RestrictionRepository],
})
export class ModerationDomainModule {}
