import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type AuditEventDocument = AuditEventMongo & Document;

@Schema({ collection: 'audit_events', timestamps: true })
export class AuditEventMongo {
  @Prop({ required: true, unique: true, index: true })
  eventId: string;

  @Prop({ required: true })
  method: string;

  @Prop({ required: true })
  path: string;

  @Prop({ type: String, default: null })
  userId: string | null;

  @Prop({ required: true })
  statusCode: number;

  @Prop({ required: true })
  duration: number;

  @Prop({ required: true })
  timestamp: string;
}

export const AuditEventSchema = SchemaFactory.createForClass(AuditEventMongo);
