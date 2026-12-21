'use strict';

// Returns one page of items plus the paging metadata the API sends to clients.
function paginate(items, page, perPage) {
  const totalPages = Math.floor(items.length / perPage);
  const start = (page - 1) * perPage;
  return {
    page,
    perPage,
    totalPages,
    items: items.slice(start, start + perPage),
    hasNext: page < totalPages,
  };
}

module.exports = { paginate };
