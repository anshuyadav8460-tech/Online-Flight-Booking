
document.addEventListener("DOMContentLoaded", loadMyBookings);

// Escape values before adding them to printable HTML
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function loadMyBookings() {
  const message = document.getElementById("bookings-message");
  const list = document.getElementById("bookings-list");

  if (!getToken()) {
    message.textContent = "Please login to view your bookings.";
    return;
  }

  try {
    const result = await apiRequest("/bookings/my-bookings");

    const bookings =
      result.bookings ||
      result.data?.bookings ||
      result.data ||
      [];

    message.textContent = "";
    list.innerHTML = "";

    if (!Array.isArray(bookings) || bookings.length === 0) {
      message.textContent = "No bookings found.";
      return;
    }

    bookings.forEach((booking) => {
      const flight =
        booking.flight && typeof booking.flight === "object"
          ? booking.flight
          : {};

      const paymentStatus = booking.paymentStatus || "pending";
      const bookingStatus = booking.bookingStatus || "pending";

      const card = document.createElement("div");
      card.className = "booking-card";

      const title = document.createElement("h3");
      title.textContent = `Booking - ${booking.pnr || "N/A"}`;
      card.appendChild(title);

      const info = document.createElement("div");
      info.className = "booking-info";

      const details = [
        ["PNR", booking.pnr || "N/A"],
        ["Airline", flight.airline || "N/A"],
        ["Flight Number", flight.flightNumber || "N/A"],
        ["From", flight.source || "N/A"],
        ["To", flight.destination || "N/A"],
        ["Departure", flight.departureTime
          ? new Date(flight.departureTime).toLocaleString()
          : "N/A"],
        ["Passengers", booking.passengers?.length || 0],
        ["Total Amount", `₹${booking.totalAmount ?? 0}`]
      ];

      details.forEach(([label, value]) => {
        const p = document.createElement("p");
        p.textContent = `${label}: ${value}`;
        info.appendChild(p);
      });

      card.appendChild(info);

      const status = document.createElement("p");
      status.textContent =
        `Booking Status: ${bookingStatus} | Payment Status: ${paymentStatus}`;
      card.appendChild(status);

      const actions = document.createElement("div");

      // Pay Now
      if (bookingStatus === "pending" && paymentStatus === "pending") {
        const payButton = document.createElement("button");
        payButton.className = "booking-action pay-btn";
        payButton.textContent = "Pay Now";

        payButton.addEventListener("click", async () => {
          payButton.disabled = true;
          payButton.textContent = "Processing...";

          try {
            await payForBooking(booking._id);
          } catch (error) {
            alert(error.message || "Payment could not be started.");
            payButton.disabled = false;
            payButton.textContent = "Pay Now";
          }
        });

        actions.appendChild(payButton);

        // Cancel Booking
        const cancelButton = document.createElement("button");
        cancelButton.className = "booking-action cancel-btn";
        cancelButton.textContent = "Cancel Booking";

        cancelButton.addEventListener("click", async () => {
          if (!confirm("Are you sure you want to cancel this booking?")) {
            return;
          }

          cancelButton.disabled = true;
          cancelButton.textContent = "Cancelling...";

          try {
            await apiRequest(`/bookings/cancel/${booking._id}`, {
              method: "PATCH"
            });

            alert("Booking cancelled successfully!");
            loadMyBookings();
          } catch (error) {
            alert(error.message || "Unable to cancel booking.");
            cancelButton.disabled = false;
            cancelButton.textContent = "Cancel Booking";
          }
        });

        actions.appendChild(cancelButton);
      }

      // Download Ticket after successful payment
      if (bookingStatus === "confirmed" && paymentStatus === "paid") {
        const ticketButton = document.createElement("button");
        ticketButton.className = "booking-action pay-btn";
        ticketButton.textContent = "Download Ticket (PDF)";

        ticketButton.addEventListener("click", () => {
          downloadTicket(booking);
        });

        actions.appendChild(ticketButton);
      }

      card.appendChild(actions);
      list.appendChild(card);
    });

  } catch (error) {
    message.textContent = error.message || "Unable to load bookings.";
    message.style.color = "red";
  }
}

// Generate printable flight ticket
function downloadTicket(booking) {
  const flight = booking.flight || {};

  const passengers = (booking.passengers || []).map((passenger, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHTML(passenger.name)}</td>
      <td>${escapeHTML(passenger.age)}</td>
      <td>${escapeHTML(passenger.gender)}</td>
      <td>${escapeHTML(passenger.seatNumber)}</td>
    </tr>
  `).join("");

  const departure = flight.departureTime
    ? new Date(flight.departureTime).toLocaleString()
    : "N/A";

  const arrival = flight.arrivalTime
    ? new Date(flight.arrivalTime).toLocaleString()
    : "N/A";

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    alert("Please allow pop-ups to download your ticket.");
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Flight Ticket - ${escapeHTML(booking.pnr)}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 35px;
          color: #222;
        }
        .ticket {
          max-width: 750px;
          margin: auto;
          border: 2px solid #2563eb;
          border-radius: 12px;
          padding: 25px;
        }
        h1 {
          color: #2563eb;
          text-align: center;
        }
        .subtitle {
          text-align: center;
          color: #555;
        }
        .details {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
          margin: 25px 0;
        }
        .details div {
          padding: 10px;
          background: #f1f5f9;
          border-radius: 5px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 20px;
        }
        th, td {
          border: 1px solid #ddd;
          padding: 10px;
          text-align: left;
        }
        th {
          background: #2563eb;
          color: white;
        }
        .success {
          color: green;
          font-weight: bold;
        }
        .footer {
          text-align: center;
          margin-top: 30px;
          color: #555;
        }
        @media print {
          body { padding: 0; }
          .ticket { border: 2px solid #2563eb; }
        }
      </style>
    </head>
    <body>
      <div class="ticket">
        <h1>✈ FLIGHT TICKET</h1>
        <p class="subtitle">Online Flight Booking</p>

        <hr>

        <div class="details">
          <div><b>PNR:</b> ${escapeHTML(booking.pnr)}</div>
          <div><b>Airline:</b> ${escapeHTML(flight.airline)}</div>
          <div><b>Flight Number:</b> ${escapeHTML(flight.flightNumber)}</div>
          <div><b>From:</b> ${escapeHTML(flight.source)}</div>
          <div><b>To:</b> ${escapeHTML(flight.destination)}</div>
          <div><b>Departure:</b> ${escapeHTML(departure)}</div>
          <div><b>Arrival:</b> ${escapeHTML(arrival)}</div>
          <div><b>Total Amount:</b> ₹${escapeHTML(booking.totalAmount)}</div>
        </div>

        <h3>Passenger Details</h3>

        <table>
          <thead>
            <tr>
              <th>S.No.</th>
              <th>Name</th>
              <th>Age</th>
              <th>Gender</th>
              <th>Seat</th>
            </tr>
          </thead>
          <tbody>
            ${passengers}
          </tbody>
        </table>

        <h3 class="success">Payment Status: PAID</h3>
        <h3 class="success">Booking Status: CONFIRMED</h3>

        <div class="footer">
          <p>Thank you for booking with us!</p>
          <p>Please carry valid identification during your journey.</p>
        </div>
      </div>

      <script>
        window.onload = function() {
          window.print();
        };
      <\/script>
    </body>
    </html>
  `);

  printWindow.document.close();
}
