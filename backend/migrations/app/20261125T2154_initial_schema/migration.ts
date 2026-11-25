#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/820bd2c77495140dcdd74f4da4555147ddbbc21f66f30913488936cda0b7e2da/contract';
import endContract from '../../snapshots/820bd2c77495140dcdd74f4da4555147ddbbc21f66f30913488936cda0b7e2da/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'AiRecord',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('humanIntervention', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('outputSummary', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ownerId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('privacyVeto', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('prompt', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('purpose', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reviewComment', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reviewerId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('draft'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('taskId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tool', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('toolOther', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('verificationEvidence', 'text', {
            notNull: true,
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('warnings', 'text[]', {
            notNull: true,
            default: lit([]),
            codecRef: { codecId: 'pg/text@1', many: true },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'AiRecord_status_check_ac826e83',
            sql`"status" IN ('draft', 'pending_review', 'approved', 'changes_requested')`,
          ),
          checkExpression(
            'AiRecord_tool_check_64b0719a',
            sql`"tool" IN ('claude', 'chatgpt', 'copilot', 'gemini', 'other')`,
          ),
          checkExpression(
            'AiRecord_warnings_elem_not_null_43512328',
            sql`array_position("warnings", NULL) IS NULL`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'AuditLog',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('actorId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('changes', 'json', { codecRef: { codecId: 'pg/json@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('recordId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'AuditLog_action_check_21c23fa6',
            sql`"action" IN ('created', 'updated', 'scored', 'submitted', 'approved', 'changes_requested', 'approval_reset')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Invite',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('createdById', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('expiresAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('tokenHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('usedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Invite_role_check_eb555d42', sql`"role" IN ('member', 'evaluator')`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Membership',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [
          primaryKey(['teamId', 'userId']),
          checkExpression(
            'Membership_role_check_fdb2b26e',
            sql`"role" IN ('lead', 'member', 'evaluator')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Phase',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('endDate', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('number', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('startDate', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Score',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('d', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('dReason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('dirPercent', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('i', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('iReason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('r', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('rReason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('recordId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('vetoed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Task',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('dueDate', 'date', { codecRef: { codecId: 'pg/date-string@1' } }),
          col('highRisk', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('noAiUsed', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('phaseId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TaskAssignee',
        columns: [
          col('assignedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('taskId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('teamId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['taskId', 'userId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Team',
        columns: [
          col('course', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('maxMembers', 'int4', {
            notNull: true,
            default: lit(7),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('minMembers', 'int4', {
            notNull: true,
            default: lit(5),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('term', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('passwordHash', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('studentNo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'AiRecord',
        constraint: 'AiRecord_id_teamId_key',
        columns: ['id', 'teamId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Invite',
        constraint: 'Invite_tokenHash_key',
        columns: ['tokenHash'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Phase',
        constraint: 'Phase_id_teamId_key',
        columns: ['id', 'teamId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Phase',
        constraint: 'Phase_teamId_number_key',
        columns: ['teamId', 'number'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Score',
        constraint: 'Score_recordId_key',
        columns: ['recordId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Score',
        constraint: 'Score_recordId_teamId_key',
        columns: ['recordId', 'teamId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Task',
        constraint: 'Task_id_teamId_key',
        columns: ['id', 'teamId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'User',
        constraint: 'User_email_key',
        columns: ['email'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiRecord',
        index: 'AiRecord_taskId_createdAt_idx_f41547ff',
        columns: ['taskId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiRecord',
        index: 'AiRecord_taskId_teamId_idx_8cd5a38b',
        columns: ['taskId', 'teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiRecord',
        index: 'AiRecord_teamId_createdAt_idx_c55ee441',
        columns: ['teamId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiRecord',
        index: 'AiRecord_teamId_idx_f2b72ab3',
        columns: ['teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiRecord',
        index: 'AiRecord_teamId_ownerId_idx_2ab72371',
        columns: ['teamId', 'ownerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AiRecord',
        index: 'AiRecord_teamId_reviewerId_idx_4eaf6fc1',
        columns: ['teamId', 'reviewerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_recordId_createdAt_idx_04ad78d3',
        columns: ['recordId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_recordId_teamId_idx_4b5cd5a5',
        columns: ['recordId', 'teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_teamId_actorId_idx_bf56c80f',
        columns: ['teamId', 'actorId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AuditLog',
        index: 'AuditLog_teamId_createdAt_idx_c55ee441',
        columns: ['teamId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Invite',
        index: 'Invite_teamId_createdById_idx_1b3fbd88',
        columns: ['teamId', 'createdById'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Invite',
        index: 'Invite_teamId_expiresAt_idx_5632f665',
        columns: ['teamId', 'expiresAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Invite',
        index: 'Invite_teamId_idx_f2b72ab3',
        columns: ['teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Membership',
        index: 'Membership_teamId_idx_f2b72ab3',
        columns: ['teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Membership',
        index: 'Membership_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Phase',
        index: 'Phase_teamId_idx_f2b72ab3',
        columns: ['teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Task',
        index: 'Task_phaseId_teamId_idx_abb3b325',
        columns: ['phaseId', 'teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Task',
        index: 'Task_teamId_idx_f2b72ab3',
        columns: ['teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Task',
        index: 'Task_teamId_phaseId_idx_e9e4beee',
        columns: ['teamId', 'phaseId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TaskAssignee',
        index: 'TaskAssignee_taskId_teamId_idx_8cd5a38b',
        columns: ['taskId', 'teamId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TaskAssignee',
        index: 'TaskAssignee_teamId_userId_idx_c0d24461',
        columns: ['teamId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'User',
        index: 'User_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AiRecord',
        foreignKey: {
          name: 'AiRecord_teamId_fkey',
          columns: ['teamId'],
          references: { schema: 'public', table: 'Team', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AiRecord',
        foreignKey: {
          name: 'AiRecord_taskId_teamId_fkey',
          columns: ['taskId', 'teamId'],
          references: { schema: 'public', table: 'Task', columns: ['id', 'teamId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AiRecord',
        foreignKey: {
          name: 'AiRecord_teamId_ownerId_fkey',
          columns: ['teamId', 'ownerId'],
          references: { schema: 'public', table: 'Membership', columns: ['teamId', 'userId'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AiRecord',
        foreignKey: {
          name: 'AiRecord_teamId_reviewerId_fkey',
          columns: ['teamId', 'reviewerId'],
          references: { schema: 'public', table: 'Membership', columns: ['teamId', 'userId'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AuditLog',
        foreignKey: {
          name: 'AuditLog_recordId_teamId_fkey',
          columns: ['recordId', 'teamId'],
          references: { schema: 'public', table: 'AiRecord', columns: ['id', 'teamId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AuditLog',
        foreignKey: {
          name: 'AuditLog_teamId_actorId_fkey',
          columns: ['teamId', 'actorId'],
          references: { schema: 'public', table: 'Membership', columns: ['teamId', 'userId'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Invite',
        foreignKey: {
          name: 'Invite_teamId_fkey',
          columns: ['teamId'],
          references: { schema: 'public', table: 'Team', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Invite',
        foreignKey: {
          name: 'Invite_teamId_createdById_fkey',
          columns: ['teamId', 'createdById'],
          references: { schema: 'public', table: 'Membership', columns: ['teamId', 'userId'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Membership',
        foreignKey: {
          name: 'Membership_teamId_fkey',
          columns: ['teamId'],
          references: { schema: 'public', table: 'Team', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Membership',
        foreignKey: {
          name: 'Membership_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Phase',
        foreignKey: {
          name: 'Phase_teamId_fkey',
          columns: ['teamId'],
          references: { schema: 'public', table: 'Team', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Score',
        foreignKey: {
          name: 'Score_recordId_teamId_fkey',
          columns: ['recordId', 'teamId'],
          references: { schema: 'public', table: 'AiRecord', columns: ['id', 'teamId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Task',
        foreignKey: {
          name: 'Task_teamId_fkey',
          columns: ['teamId'],
          references: { schema: 'public', table: 'Team', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Task',
        foreignKey: {
          name: 'Task_phaseId_teamId_fkey',
          columns: ['phaseId', 'teamId'],
          references: { schema: 'public', table: 'Phase', columns: ['id', 'teamId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TaskAssignee',
        foreignKey: {
          name: 'TaskAssignee_taskId_teamId_fkey',
          columns: ['taskId', 'teamId'],
          references: { schema: 'public', table: 'Task', columns: ['id', 'teamId'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TaskAssignee',
        foreignKey: {
          name: 'TaskAssignee_teamId_userId_fkey',
          columns: ['teamId', 'userId'],
          references: { schema: 'public', table: 'Membership', columns: ['teamId', 'userId'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
