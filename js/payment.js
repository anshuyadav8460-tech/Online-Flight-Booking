
// =====================================
// ONLINE FLIGHT BOOKING - PAYMENT.JS
// =====================================

// Razorpay Checkout URL
const RAZORPAY_CHECKOUT_URL =
  "https://checkout.razorpay.com/v1/checkout.js";

// Razorpay Test Key ID
// Key Secret frontend mein kabhi mat rakhna.
const RAZORPAY_KEY_ID = "rzp_test_UDQ52jCYDZF7GM";


// =====================================
// LOAD RAZORPAY CHECKOUT SCRIPT
// =====================================

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="' + RAZORPAY_CHECKOUT_URL + '"]'
    );

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(true));
      existingScript.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");

    script.src = RAZORPAY_CHECKOUT_URL;
    script.async = true;

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
}


// =====================================
// PAY FOR BOOKING
// =====================================

async function payForBooking(bookingId) {
  try {

    // 1. Check login
    const token = getToken();

    if (!token) {
      alert("Please login before making payment!");
      window.location.href = "login.html";
      return;
    }

    // 2. Check booking ID
    if (!bookingId) {
      alert("Booking ID is missing!");
      return;
    }

    // 3. Check Razorpay Key ID
    if (
      !RAZORPAY_KEY_ID ||
      RAZORPAY_KEY_ID.trim() === ""
    ) {
      alert("Please add your Razorpay Key ID in payment.js");
      return;
    }

    // 4. Load Razorpay
    const scriptLoaded = await loadRazorpayScript();

    if (!scriptLoaded || !window.Razorpay) {
      throw new Error(
        "Razorpay Checkout failed to load. Please try again."
      );
    }

    // 5. Create order from backend
    const orderResponse = await apiRequest(
      "/payments/create-order",
      {
        method: "POST",
        body: JSON.stringify({
          bookingId: bookingId
        })
      }
    );

    const order =
      orderResponse.order ||
      orderResponse.data?.order;

    if (!order || !order.id) {
      console.error("Order response:", orderResponse);
      throw new Error("Payment order could not be created.");
    }

    if (!order.amount || !order.currency) {
      throw new Error("Invalid payment order details.");
    }

    // 6. Razorpay Checkout Options
    const options = {
      key: RAZORPAY_KEY_ID,

      amount: order.amount,
      currency: order.currency,

      name: "Online Flight Booking",
      description: "Flight Ticket Payment",

      order_id: order.id,

      handler: async function (response) {

        try {

          // 7. Verify payment on backend
          const verification = await apiRequest(
            "/payments/verify-payment",
            {
              method: "POST",
              body: JSON.stringify({
                bookingId: bookingId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              })
            }
          );

          if (verification.success) {

            alert(
              "Payment successful! Your ticket is confirmed."
            );

            window.location.reload();

          } else {

            alert(
              verification.message ||
              "Payment verification failed."
            );

          }

        } catch (error) {

          console.error(
            "Payment verification error:",
            error
          );

          alert(
            error.message ||
            "Payment verification failed."
          );

        }
      },

      modal: {
        ondismiss: function () {
          alert(
            "Payment window closed. Your payment is still pending."
          );
        }
      },

      theme: {
        color: "#2563eb"
      }
    };

    // 8. Open Razorpay Checkout
    const razorpay = new window.Razorpay(options);

    razorpay.on("payment.failed", function (response) {

      console.error(
        "Payment failed:",
        response.error
      );

      alert(
        response.error.description ||
        "Payment failed. Please try again."
      );

    });

    razorpay.open();

  } catch (error) {

    console.error("Payment error:", error);

    alert(
      error.message ||
      "Unable to start payment."
    );

  }
}
