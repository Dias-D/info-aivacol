import { MigrationInterface, QueryRunner, Table } from 'typeorm';

export class CreateUsers1749254400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          {
            name: 'id',
            type: 'uniqueidentifier',
            isPrimary: true,
            default: 'NEWSEQUENTIALID()',
          },
          {
            name: 'nickname',
            type: 'nvarchar',
            length: '100',
            isUnique: true,
          },
          {
            name: 'name',
            type: 'nvarchar',
            length: '200',
          },
          {
            name: 'email',
            type: 'nvarchar',
            length: '200',
            isUnique: true,
          },
          {
            name: 'password',
            type: 'nvarchar',
            length: '255',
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
    await queryRunner.dropTable('users');
  }
}
