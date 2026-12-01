// Полный список статусов заказа по порядку (20 этапов)
export const ORDER_STATUS_FLOW = [
  'NEW_REQUEST', 'FIRST_CONTACT', 'QUALIFICATION', 'PRELIMINARY_CALC',
  'MEASUREMENT_SCHEDULED', 'MEASUREMENT_DONE', 'DESIGNING', 'DESIGN_REVIEW',
  'CALC_APPROVED', 'CONTRACT', 'PREPAYMENT', 'PRODUCTION_PREP',
  'PRODUCTION_ACCEPTED', 'MANUFACTURING', 'READY', 'DELIVERY',
  'INSTALLATION', 'ACCEPTANCE', 'CLOSING', 'WARRANTY',
] as const;

// Метки статусов для backend
export const ORDER_STATUS_LABELS: Record<string, string> = {
  NEW_REQUEST: 'Новая заявка',
  FIRST_CONTACT: 'Первичный контакт',
  QUALIFICATION: 'Квалификация',
  PRELIMINARY_CALC: 'Предварительный расчёт',
  MEASUREMENT_SCHEDULED: 'Замер запланирован',
  MEASUREMENT_DONE: 'Замер выполнен',
  DESIGNING: 'Проектирование',
  DESIGN_REVIEW: 'Проект на согласовании',
  CALC_APPROVED: 'Расчёт утверждён',
  CONTRACT: 'Договор',
  PREPAYMENT: 'Предоплата',
  PRODUCTION_PREP: 'Подготовка производства',
  PRODUCTION_ACCEPTED: 'У производства',
  MANUFACTURING: 'Изготовление',
  READY: 'Готовность',
  DELIVERY: 'Доставка',
  INSTALLATION: 'Монтаж',
  ACCEPTANCE: 'Приёмка',
  CLOSING: 'Закрытие',
  WARRANTY: 'Гарантия',
  // Вне последовательности этапов: терминальный статус отмены
  CANCELLED: 'Отменён',
};

// Контрольные условия перехода между статусами
export const TRANSITION_RULES: Record<string, string[]> = {
  PREPAYMENT: ['Необходимо наличие утверждённого расчёта (CALC_APPROVED) и подписанного договора (CONTRACT)'],
  PRODUCTION_PREP: ['Необходима предоплата не менее 50% от суммы заказа'],
  PRODUCTION_ACCEPTED: ['Должно быть создано производственное задание'],
  DELIVERY: ['Производство должно быть завершено (READY)'],
  INSTALLATION: ['Доставка должна быть завершена'],
  ACCEPTANCE: ['Монтаж должен быть завершён'],
};
