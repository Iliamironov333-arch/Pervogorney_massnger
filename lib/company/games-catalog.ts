export interface ShopProduct {
  id: string
  name: string
  category: string
  price: number
}

export interface ShopStore {
  id: string
  name: string
  description: string
  products: ShopProduct[]
  sharedCatalog?: string
}

export const gamesStores: ShopStore[] = [
  {
    id: 'tolan',
    name: 'Tolan',
    description: 'Игровые предметы и эффекты',
    products: [
      { id: 'tolan-time', name: 'Дополнительное время', category: '+ бонус', price: 3 },
      { id: 'tolan-slow', name: 'Зелье замедления (30 сек.)', category: 'Эффект', price: 2 },
      { id: 'tolan-invisible', name: 'Зелье невидимости (30 сек.)', category: 'Эффект', price: 4 },
      { id: 'tolan-tornado', name: 'Торнадо на игрока', category: 'Атака', price: 4 },
      { id: 'tolan-shield', name: 'Щит', category: 'Защита', price: 2 },
    ],
  },
  {
    id: 'colours',
    name: 'Colours',
    description: 'Время, управление раундом и эффекты',
    products: [
      { id: 'colours-time', name: '+50 к времени вам', category: 'Бонус времени', price: 1 },
      { id: 'colours-freeze', name: 'Заморозить раунд', category: 'Контроль', price: 3 },
      { id: 'colours-nemo', name: 'Немо-отпрос I', category: 'Эффект', price: 3 },
      { id: 'colours-rule', name: 'Отключить правило', category: 'Наблюдательство', price: 1 },
      { id: 'colours-color', name: 'Сменить цвет', category: 'Кастомизация', price: 2 },
      { id: 'colours-shield', name: 'Щит времени', category: 'Защита', price: 2 },
    ],
  },
  {
    id: 'tasks',
    name: 'Tasks',
    description: 'Купоны, награды и управление заданиями',
    products: [
      { id: 'tasks-vip-coupon', name: '1× VIP-купон', category: 'Pay Payments', price: 6 },
      { id: 'tasks-coupon', name: '1× купон', category: 'Pay Payments', price: 2 },
      { id: 'tasks-double-rewards', name: '×2 импортных наград', category: 'Silver', price: 5 },
      { id: 'tasks-more', name: 'Больше заданий', category: '1 десерт', price: 3 },
      { id: 'tasks-second-chance', name: 'Второй шанс', category: '1 десерт', price: 4 },
      { id: 'tasks-take', name: 'Отобрать задания', category: 'Только с разрешения', price: 4 },
      { id: 'tasks-offer', name: 'Своё предложение', category: 'Предложение', price: 4 },
      { id: 'tasks-create', name: 'Создать своё задание', category: 'Создание', price: 5 },
    ],
  },
  {
    id: 'gazebo',
    name: 'Беседка',
    description: 'Тот же каталог, что и у Tolan',
    products: [],
    sharedCatalog: 'tolan',
  },
]
