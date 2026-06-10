import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
} from 'typeorm';

export class CreateVehicles1749254400002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'vehicles',
        columns: [
          {
            name: 'id',
            type: 'uniqueidentifier',
            isPrimary: true,
            default: 'NEWSEQUENTIALID()',
          },
          {
            name: 'license_plate',
            type: 'nvarchar',
            length: '20',
            isUnique: true,
          },
          {
            name: 'chassis',
            type: 'nvarchar',
            length: '50',
            isUnique: true,
          },
          {
            name: 'renavam',
            type: 'nvarchar',
            length: '20',
          },
          {
            name: 'year',
            type: 'int',
          },
          {
            name: 'model_id',
            type: 'uniqueidentifier',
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
      'vehicles',
      new TableForeignKey({
        columnNames: ['model_id'],
        referencedTableName: 'models',
        referencedColumnNames: ['id'],
        // SQL Server não suporta RESTRICT; NO ACTION tem o mesmo efeito
        // (impede remover um model que ainda tenha veículos).
        onDelete: 'NO ACTION',
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('vehicles');
    const fk = table?.foreignKeys.find((k) =>
      k.columnNames.includes('model_id'),
    );
    if (fk) await queryRunner.dropForeignKey('vehicles', fk);
    await queryRunner.dropTable('vehicles');
  }
}
