import { ApiHideProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';
import { Brand } from '../brands/brand.entity';

@Entity('models')
export class Model extends BaseEntity {
  @Column({ length: 200 })
  name: string;

  // FK interna (queries, associação). Não aparece na resposta nem no Swagger —
  // a relação é exposta apenas pelo objeto `brand` (cujo id é este valor).
  @Exclude()
  @ApiHideProperty()
  @Column({ name: 'brand_id', nullable: true, type: 'uniqueidentifier' })
  brandId: string | null;

  @ManyToOne(() => Brand, (brand) => brand.models, {
    nullable: true,
    eager: false,
  })
  @JoinColumn({ name: 'brand_id' })
  brand: Brand | null;
}
