import React from 'react';
import Header from '../../components/Header';

const Notifications = () => {
  const loggedInName = localStorage.getItem("userName") || "Customer";
  return (
    <div>
      <Header userName={loggedInName} />
      <div style={{ padding: '50px', color: 'white', textAlign: 'center' }}>
        <h1>Notifications</h1>
      </div>
    </div>
  );
};

export default Notifications;