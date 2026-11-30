import api from './index';

// Department, Designation, Role and Right answer on paginated list endpoints
// that wrap the rows: { success, message, total, page, size, totalPages, list }.
const ALL = 1000;

const rows = (res) => {
  const body = res?.data;
  return Array.isArray(body) ? body : (body?.list ?? []);
};

const pageOf = (res) => {
  const body = res?.data;
  if (Array.isArray(body)) return { list: body, total: body.length };
  const list = body?.list ?? [];
  return { list, total: body?.total ?? list.length };
};

// Searching is the server's job. Each endpoint takes the typed text as
// `keyword` plus a `searchFields` list naming the columns it should match, so
// every master declares its own fields once here and no screen filters rows.
const ENDPOINTS = {
  departments: {
    url: '/api/departments/list',
    searchFields: 'name,description,createdBy.name'
  },
  designation: {
    url: '/api/designation/list',
    searchFields: 'name,description,departmentData.name,createdBy.name'
  },
  roles: {
    url: '/api/roles/list',
    searchFields: 'name,departmentData.name,createdBy.name'
  },
  rights: {
    url: '/api/rights/list',
    searchFields: 'name,departmentData.name,categoryData.name,createdBy.name'
  }
};

// `keyword` and `searchFields` are only sent when the user has actually typed
// something, so a plain listing stays a plain listing. Sorting is not a param:
// the screens sort the rows they already hold.
const params = (key, { page = 1, size = ALL, search = '' } = {}) => ({
  page,
  size,
  ...(search ? { keyword: search, searchFields: ENDPOINTS[key].searchFields } : {})
});

// Full master: for selects that need every option and for exports. The server
// caps the page size (e.g. 100), so when `total` says rows are missing the
// remaining pages are fetched too.
const getAll = (key) => async (opts) => {
  const get = (page, size) =>
    api.get(ENDPOINTS[key].url, { params: params(key, { ...opts, page, size }) });

  const first = await get(1, ALL);
  const body = first?.data;
  const list = rows(first);
  if (Array.isArray(body)) return list;

  const total = body?.total ?? list.length;
  const size = Math.min(body?.size || list.length, list.length);
  if (!size || list.length >= total) return list;

  const pages = Math.ceil(total / size);
  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => get(i + 2, size).then(rows))
  );
  return list.concat(...rest);
};

// One page: the table fetches only the rows it shows and gets `total` for the pager.
const getPage = (key) => (opts) =>
  api.get(ENDPOINTS[key].url, { params: params(key, { size: 10, ...opts }) }).then(pageOf);

export const getDepartments = getAll('departments');
export const getDesignations = getAll('designation');
export const getRoles = getAll('roles');
export const getRights = getAll('rights');

export const getRolesPage = getPage('roles');
export const getRightsPage = getPage('rights');
