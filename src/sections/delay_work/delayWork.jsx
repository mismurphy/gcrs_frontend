// sections/delay_work/delayWork.jsx
import React, { useState, useEffect } from 'react';
import { Spinner, Alert, Button, Modal, Table } from 'react-bootstrap';
import { FaSyncAlt, FaExclamationTriangle } from 'react-icons/fa';
import api from '../../api/index';

const DelayWork = ({ show, onClose }) => {
  const [delayData, setDelayData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const userId = localStorage.getItem('userid');

  // Process workflow data to match your table format
  const processWorkflowData = (workflows) => {
    return workflows.map(item => {
      const startTime = new Date(item.start_time);
      const tatDays = item.workflowStep?.tat || 1; // TAT in DAYS

      // Calculate due date by adding TAT days to start time
      const dueDate = new Date(startTime);
      dueDate.setDate(dueDate.getDate() + tatDays);

      const now = new Date();

      // Calculate delay in days
      let delayDays = 0;
      if (now > dueDate) {
        // Calculate full days of delay
        const diffTime = Math.abs(now - dueDate);
        delayDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      }

      // Check if assigned user matches current user
      const assignedUserIds = item.workflowStep?.workflowSubSteps?.map(sub => sub.assigned_user_id) || [];
      const isAssignedToUser = assignedUserIds.includes(userId);

      // Determine classification based on delay
      let classification = item.classification;
      if (!classification) {
        if (delayDays > 0) {
          classification = 'Delayed';
        } else if (now > new Date(dueDate.setDate(dueDate.getDate() - 1))) { // Due within 1 day
          classification = 'Near due';
        } else {
          classification = 'On time';
        }
      }

      return {
        id: item.id,
        workflow_instance_id: item.workflow_instance_id,
        order_id: item.order_id,
        task_id: item.document_id,
        task_name: item.document_type || item.workflowStep?.name || 'N/A',
        assigned_date: item.start_time,
        due_date: dueDate.toISOString(),
        delay_days: delayDays,
        status: item.status,
        classification: classification,
        step_number: item.step_number,
        tat_days: tatDays,
        is_assigned_to_user: isAssignedToUser,
        raw_data: item // Keep original data for details
      };
    }).filter(item => item.is_assigned_to_user); // Only show tasks assigned to current user
  };

  const fetchAllDelayWork = async () => {
    try {
      setLoading(true);
      setError('');

      const [workflowsResponse] = await Promise.all([
        api.get(`/api/order-master/order-pending-workflow/${userId}`),
      ]);

      let combinedData = [];
      if (workflowsResponse.data.success && Array.isArray(workflowsResponse.data.data)) {
        // Process workflow data
        const processedWorkflows = processWorkflowData(workflowsResponse.data.data);
        combinedData = [...combinedData, ...processedWorkflows];
      }

      // Sort by delay days (highest first) and then by due date
      combinedData.sort((a, b) => {
        if (b.delay_days !== a.delay_days) {
          return b.delay_days - a.delay_days;
        }
        return new Date(a.due_date) - new Date(b.due_date);
      });

      setDelayData(combinedData);

    } catch (err) {
      console.error('Error fetching delay work:', err);
      setError(err.response?.data?.message || 'Failed to load delay work data');
      setDelayData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (show) {
      fetchAllDelayWork();
    }
  }, [show, userId]);

  const handleRefresh = () => {
    fetchAllDelayWork();
  };

  const handleClose = () => {

    onClose();
  };






  if (!show) return null;

  return (
    <Modal
      show={show}
      onHide={handleClose}
      size="md"
      centered
      backdrop="static"
    >
      <Modal.Header closeButton className="bg-warning text-dark">
        <Modal.Title>
          <FaExclamationTriangle className="me-2" />
          Delayed Work
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" variant="primary" />
            <p className="mt-2">Loading pending tasks...</p>
          </div>
        ) : error ? (
          <Alert variant="danger">
            <Alert.Heading>Error</Alert.Heading>
            <p>{error}</p>
            <Button variant="outline-danger" size="sm" onClick={handleRefresh} className="mt-2">
              <FaSyncAlt /> Retry
            </Button>
          </Alert>
        ) : delayData.length === 0 ? (
          <></>
        ) : (
          <>


            <div className="table-responsive" style={{ maxHeight: '500px', overflowY: 'auto' }}>
              <Table striped hover size="sm">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Task Name</th>
                    <th>Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {delayData.map((item, index) => (
                    <tr
                      key={`${item.workflow_instance_id}-${item.step_number}`}
                    >
                      <td>{index + 1}</td>
                      <td>
                        <strong>{item.task_name}</strong>
                      </td>
                      <td>
                        <span className={item.delay_days > 0 ? 'text-danger fw-bold' : ''}>
                          {new Date(item.due_date).toLocaleDateString()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          </>
        )}


      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" onClick={handleClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default DelayWork;