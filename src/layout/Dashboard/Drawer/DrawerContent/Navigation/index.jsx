import PropTypes from 'prop-types';
import { useState } from 'react';

// react-bootstrap
import ListGroup from 'react-bootstrap/ListGroup';

// project-imports
import NavItem from './NavItem';
import NavGroup from './NavGroup';

// ==============================|| NAVIGATION ||============================== //

export default function Navigation({ selectedItems, setSelectedItems, setSelectTab, menuItems }) {
  const [selectedID, setSelectedID] = useState('');
  const [selectedLevel, setSelectedLevel] = useState(0);

  if (!menuItems?.length) {
    return <div className="nav-empty">No menu items available</div>;
  }

  const navGroups = menuItems.map((item) => {
    switch (item.type) {
      case 'group':
        return (
          <NavGroup
            key={item.id}
            item={item}
            setSelectedID={setSelectedID}
            setSelectedItems={setSelectedItems}
            setSelectedLevel={setSelectedLevel}
            selectedLevel={selectedLevel}
            selectedID={selectedID}
            selectedItems={selectedItems}
            setSelectTab={setSelectTab ?? (() => {})}
          />
        );

      case 'item':
        return (
          <ListGroup.Item key={item.id}>
            <NavItem item={item} level={1} isParents />
          </ListGroup.Item>
        );

      default:
        return (
          <h6 key={item.id} color="error" className="align-items-center">
            Unsupported navigation type: "{item.type}"
          </h6>
        );
    }
  });

  return <ul className="pc-navbar d-block">{navGroups}</ul>;
}

Navigation.propTypes = {
  selectedItems: PropTypes.any,
  setSelectedItems: PropTypes.oneOfType([PropTypes.func, PropTypes.any]),
  setSelectTab: PropTypes.oneOfType([PropTypes.func, PropTypes.any]),
  menuItems: PropTypes.array.isRequired, // ✅ now an array
};
