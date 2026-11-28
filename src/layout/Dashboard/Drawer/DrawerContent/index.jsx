import PropTypes from 'prop-types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ListGroup from 'react-bootstrap/ListGroup';

// project imports
import Navigation from './Navigation';
import { useGetMenuMaster } from 'api/menu';
import SimpleBarScroll from 'components/third-party/SimpleBar';
import menuItems from 'menu-items';
import { useAuthContext } from 'context/AuthContext';

// Items that should always be visible (by id)
const ALWAYS_VISIBLE = ['group-dashboard-loading-unique','authentication','dashboard', 'user-profile', 'help'];

export default function DrawerContent({ selectedItems, setSelectedItems }) {
  const { menuMaster } = useGetMenuMaster();
  const { pathname } = useLocation();
  const { userRights } = useAuthContext();
  const drawerOpen = menuMaster?.isDashboardDrawerOpened;

  const [open, setOpen] = useState({});

  // Recursive filter

  const filterByRights = useCallback((node) => {
  if (!node) return null;

  // ✅ Always visible items
  if (ALWAYS_VISIBLE.includes(node.id)) {
    return {
      ...node,
      children: node.children
        ? node.children.map(filterByRights).filter(Boolean)
        : node.children
    };
  }

  // ✅ Leaf node with rights
  if (!node.children) {
    if (!node.rights) return node; // no rights → keep
    const hasPermission = node.rights.some((right) =>
      userRights.includes(right)
    );
    return hasPermission ? node : null;
  }

  // ✅ Node has children
  const filteredChildren = node.children
    .map(filterByRights)
    .filter(Boolean);

  // Remove parent if no children left
  if (filteredChildren.length === 0) {
    return null;
  }

  // Keep parent with filtered children
  return { ...node, children: filteredChildren };
}, [userRights]);

  // 🔑 Filter the ENTIRE menu once
  const filteredMenu = useMemo(
    () => menuItems.items.map(filterByRights).filter(Boolean),
    [filterByRights]
  );

  const handleClick = (item) => {
    if (!item.id) return;
    const isMobile = window.innerWidth <= 1024;
    setOpen((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
    if (isMobile || !drawerOpen) {
      setSelectedItems(item);
    }
  };

  const isActive = useCallback(
    (item) => item.url && pathname.toLowerCase().includes(item.url.toLowerCase()),
    [pathname]
  );

  const autoOpenParents = useCallback((items) => {
    const openMap = {};
    const findAndMark = (entries = []) => {
      entries.forEach((item) => {
        if (item.children) {
          const match = item.children.find(
            (child) => isActive(child) || child.children?.some(isActive)
          );
          if (match) openMap[item.id] = true;
          findAndMark(item.children);
        }
      });
    };
    findAndMark(items);
    setOpen(openMap);
  }, [isActive]);

  useEffect(() => {
    autoOpenParents(filteredMenu);
  }, [autoOpenParents, filteredMenu]);
  return (
    <>
      <SimpleBarScroll style={{ height: 'calc(100vh - 74px)' }}>
        <Navigation
          selectedItems={selectedItems}
          setSelectedItems={setSelectedItems}
          setSelectTab={() => {}}
          menuItems={filteredMenu || { children: [] }} 
        />
      </SimpleBarScroll>

      <div className="tab-link">
        <div className="navbar-content pc-trigger">
          <SimpleBarScroll style={{ height: 'calc(100vh - 74px)' }}>
            <ul className="pc-navbar">
              {filteredMenu.map((group) =>
                group.children?.map((item) => (
                  <ListGroup
                    key={item.id}
                    className={`pc-item pc-hasmenu ${
                      open[item.id] ? 'pc-trigger' : ''
                    } ${isActive(item) ? 'active' : ''}`}
                  >
                    <Link
                      to={item.url || '#'}
                      className="pc-link"
                      onClick={() => handleClick(item)}
                    >
                      {item.icon && (
                        <span className="pc-micon">
                          <i className={typeof item.icon === 'string' ? item.icon : item.icon?.props.className} />
                        </span>
                      )}
                      <span className="pc-mtext">{item.title}</span>
                      {item.type === 'collapse' && (
                        <span className="pc-arrow">
                          <i className="ti ti-chevron-right" />
                        </span>
                      )}
                    </Link>

                    {open[item.id] && item.children && (
                      <ul className="pc-submenu">
                        {item.children.map((child) => (
                          <li
                            key={child.id}
                            className={`pc-item ${
                              open[child.id] ? 'pc-trigger' : ''
                            } ${isActive(child) ? 'active' : ''}`}
                          >
                            <Link
                              to={child.url || '#'}
                              className="pc-link"
                              onClick={() => handleClick(child)}
                            >
                              {child.icon && (
                                <span className="pc-micon">
                                  <i className={typeof child.icon === 'string' ? child.icon : child.icon?.props.className} />
                                </span>
                              )}
                              {child.title}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </ListGroup>
                ))
              )}
            </ul>
          </SimpleBarScroll>
        </div>
      </div>
    </>
  );
}

DrawerContent.propTypes = {
  selectedItems: PropTypes.any,
  setSelectedItems: PropTypes.oneOfType([PropTypes.func, PropTypes.any])
};
