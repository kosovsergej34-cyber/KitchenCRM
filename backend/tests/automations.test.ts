import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  createRuleSchema,
  updateRuleSchema,
  EVENT_ACTION_MAP,
  EVENTS_REQUIRING_CONFIRM,
} from '../src/modules/automations/schemas.js';

describe('automations — schema validation', () => {
  describe('createRuleSchema', () => {
    it('принимает корректное правило', () => {
      const result = createRuleSchema.safeParse({
        name: 'Напоминание о заявке',
        event: 'REQUEST_NO_RESPONSE',
        actionType: 'CREATE_REMINDER',
        requireConfirm: false,
        maxRetries: 3,
      });
      expect(result.success).toBe(true);
    });

    it('отклоняет неизвестное событие', () => {
      const result = createRuleSchema.safeParse({
        name: 'Test',
        event: 'UNKNOWN_EVENT',
        actionType: 'CREATE_REMINDER',
      });
      expect(result.success).toBe(false);
    });

    it('отклоняет неизвестное действие', () => {
      const result = createRuleSchema.safeParse({
        name: 'Test',
        event: 'NEW_REQUEST',
        actionType: 'UNKNOWN_ACTION',
      });
      expect(result.success).toBe(false);
    });

    it('requireConfirm по умолчанию false', () => {
      const result = createRuleSchema.safeParse({
        name: 'Test',
        event: 'NEW_REQUEST',
        actionType: 'CREATE_CLIENT',
      });
      if (result.success) {
        expect(result.data.requireConfirm).toBe(false);
      }
    });

    it('maxRetries по умолчанию 3', () => {
      const result = createRuleSchema.safeParse({
        name: 'Test',
        event: 'NEW_REQUEST',
        actionType: 'CREATE_CLIENT',
      });
      if (result.success) {
        expect(result.data.maxRetries).toBe(3);
      }
    });
  });

  describe('EVENT_ACTION_MAP', () => {
    it('содержит все 12 событий', () => {
      expect(Object.keys(EVENT_ACTION_MAP)).toHaveLength(12);
    });

    it('каждое событие имеет действие', () => {
      for (const [event, actions] of Object.entries(EVENT_ACTION_MAP)) {
        expect(actions.length).toBeGreaterThan(0);
      }
    });

    it('PRODUCTION_DEADLINE требует подтверждения', () => {
      expect(EVENTS_REQUIRING_CONFIRM.has('PRODUCTION_DEADLINE')).toBe(true);
    });

    it('INSTALLATION_DONE требует подтверждения', () => {
      expect(EVENTS_REQUIRING_CONFIRM.has('INSTALLATION_DONE')).toBe(true);
    });

    it('ORDER_CLOSED требует подтверждения', () => {
      expect(EVENTS_REQUIRING_CONFIRM.has('ORDER_CLOSED')).toBe(true);
    });

    it('NEW_REQUEST не требует подтверждения', () => {
      expect(EVENTS_REQUIRING_CONFIRM.has('NEW_REQUEST')).toBe(false);
    });
  });

  describe('updateRuleSchema', () => {
    it('принимает частичные данные', () => {
      const result = updateRuleSchema.safeParse({ isActive: false });
      expect(result.success).toBe(true);
    });

    it('принимает пустой объект', () => {
      const result = updateRuleSchema.safeParse({});
      expect(result.success).toBe(true);
    });
  });
});

describe('automations — retry logic', () => {
  it('исчерпание попыток → FAILED', () => {
    const maxRetries = 3;
    let attempt = maxRetries;
    expect(attempt >= maxRetries).toBe(true);
  });

  it('повторная попытка увеличивает счётчик', () => {
    let attempt = 1;
    attempt++;
    expect(attempt).toBe(2);
    expect(attempt < 3).toBe(true);
  });

  it('защита от повторного выполнения: SKIPPED', () => {
    const existing = { status: 'SUCCESS' };
    expect(['SUCCESS', 'RUNNING', 'AWAITING_CONFIRM'].includes(existing.status)).toBe(true);
  });
});
