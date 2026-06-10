import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity';

@Entity('users')
export class User extends BaseEntity {
  @Column({ unique: true, length: 100 })
  nickname: string;

  @Column({ length: 200 })
  name: string;

  @Column({ unique: true, length: 200 })
  email: string;

  @Column({ select: false })
  password: string;
}
