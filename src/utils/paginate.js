export const paginate = (items, total, { page, limit }) => ({
  items,
  pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
});
