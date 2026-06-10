import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateModels1749254400001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'models',
        columns: [
          {
            name: 'id',
            type: 'uniqueidentifier',
            isPrimary: true,
            default: 'NEWSEQUENTIALID()',
          },
          {
            name: 'name',
            type: 'nvarchar',
            length: '200',
          },
          {
            name: 'brand_id',
            type: 'uniqueidentifier',
            isNullable: true,
          },
          {
            name: 'created_by',
            type: 'nvarchar',
            length: '36',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'datetime2',
            default: 'GETUTCDATE()',
          },
          {
            name: 'updated_at',
            type: 'datetime2',
            default: 'GETUTCDATE()',
          },
        ],
      }),
      true,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('models');
  }
}
