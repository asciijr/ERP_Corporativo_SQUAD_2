import { Module } from '@nestjs/common';
import { AuthModule } from '../auth';
import { OkrsController } from './okrs.controller';
import { OkrsService } from './okrs.service';
import { TrainingController } from './training.controller';
import { TrainingService } from './training.service';

@Module({
  imports: [AuthModule],
  controllers: [TrainingController, OkrsController],
  providers: [TrainingService, OkrsService],
  exports: [TrainingService, OkrsService],
})
export class TrainingOkrsModule {}
