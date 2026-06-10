import {
  Column,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export abstract class BaseEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // Tipo explícito: com `string | null` o TypeORM não consegue inferir a coluna
  // por reflexão (union reflete como Object). nvarchar(36) espelha a migration.
  @Column({ name: 'created_by', type: 'nvarchar', length: 36, nullable: true })
  createdBy: string | null;
}
