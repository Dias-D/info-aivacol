import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
} from 'typeorm';

export class CreateBrandsAndFK1749254400003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'brands',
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
            isUnique: true,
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

    await queryRunner.createForeignKey(
      'models',
      new TableForeignKey({
        columnNames: ['brand_id'],
        referencedTableName: 'brands',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('models');
    const fk = table?.foreignKeys.find((k) =>
      k.columnNames.includes('brand_id'),
    );
    if (fk) await queryRunner.dropForeignKey('models', fk);
    await queryRunner.dropTable('brands');
  }
}
