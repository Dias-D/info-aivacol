import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Model } from '../models/model.entity';

@Entity('vehicles')
export class Vehicle extends BaseEntity {
  @Column({ name: 'license_plate', length: 20, unique: true })
  licensePlate: string;

  @Column({ length: 50, unique: true })
  chassis: string;

  @Column({ length: 20 })
  renavam: string;

  @Column({ type: 'int' })
  year: number;

  @Column({ name: 'model_id', type: 'uniqueidentifier' })
  modelId: string;

  @ManyToOne(() => Model, { eager: false })
  @JoinColumn({ name: 'model_id' })
  model: Model;
}
