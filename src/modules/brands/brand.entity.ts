import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Model } from '../models/model.entity';

@Entity('brands')
export class Brand extends BaseEntity {
  @Column({ length: 200, unique: true })
  name: string;

  @OneToMany(() => Model, (model) => model.brand)
  models: Model[];
}
