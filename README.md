 
# ✈️ Online Flight Booking System

A Full-Stack Online Flight Booking Application that allows users to search flights, view available flight details, book tickets, and manage their flight reservations through a user-friendly interface.

🌐 **Live Demo:** https://online-flight-booking-website-ten.vercel.app/

## 📌 Project Overview

Online Flight Booking System is a web-based application designed to simplify the flight booking process. Users can explore available flights, select suitable options, enter passenger details, and proceed with booking and payment.

The project includes a frontend interface and a Node.js backend with database integration and payment functionality.

## 🚀 Key Features

- **User Authentication** – Secure user registration and login.
- **Flight Search** – Search flights based on departure and destination.
- **Flight Details** – View flight information, timings, duration and ticket prices.
- **Flight Booking** – Book flights by entering passenger information.
- **Seat Management** – Manage seat availability and booking status.
- **Online Payment** – Integrated Razorpay payment gateway.
- **Payment Verification** – Verify payment transactions securely.
- **Booking Management** – Manage flight booking information.
- **Responsive UI** – User-friendly interface across different screen sizes.

## 🛠️ Tech Stack

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Node.js
- Express.js
- REST APIs

### Database
- MongoDB
- Mongoose

### Payment Integration
- Razorpay Payment Gateway

### Deployment
- Vercel (Frontend)
- Backend deployment configuration

## 📂 Project Structure

```text
Online-Flight-Booking/
│
├── index.html
├── login.html
├── css/
├── js/
├── images/
│
└── backend/
    ├── src/
    │   ├── models/
    │   ├── controllers/
    │   ├── routes/
    │   ├── middleware/
    │   └── config/
    │
    ├── server.js
    ├── package.json
    └── .env
```

## ⚙️ Installation & Setup

### 1. Clone Repository

```bash
git clone https://github.com/anshuyadav8460-tech/Online-Flight-Booking.git
```

### 2. Navigate to Project

```bash
cd Online-Flight-Booking
```

### 3. Install Backend Dependencies

```bash
cd backend
npm install
```

### 4. Configure Environment Variables

Create a `.env` file inside the backend folder.

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
RAZORPAY_KEY_ID=your_razorpay_key
RAZORPAY_KEY_SECRET=your_razorpay_secret
```

Use the environment variable names configured in your backend source code.

### 5. Start Backend Server

```bash
npm start
```

### 6. Run Frontend

Open `index.html` in your browser or use the VS Code Live Server extension.

## 💳 Payment Integration

The application integrates Razorpay to support online flight ticket payments.

Payment workflow:

1. User selects a flight.
2. User enters passenger details.
3. Backend creates a Razorpay order.
4. User completes the payment.
5. Backend verifies the payment signature.
6. Booking information is processed accordingly.

## 🔐 Security

- Environment variables for sensitive credentials.
- JWT-based authentication.
- Backend-side payment verification.
- Protected backend routes.
- Database-based booking management.

## 🎯 Project Objectives

- Build a practical full-stack web application.
- Understand REST API development.
- Implement database-driven booking workflows.
- Integrate a third-party payment gateway.
- Learn frontend and backend integration.
- Understand real-world application deployment.

## 👨‍💻 Author

**Anshu Yadav**

B.Tech – Computer Science & Engineering

- GitHub: https://github.com/anshuyadav8460-tech
- LinkedIn: https://linkedin.com/in/anshu-yadav-025838337

---

⭐ If you find this project useful, consider giving it a star!

**Built with ❤️ by Anshu Yadav**
