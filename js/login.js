
async function loginUser(email, password) {
    const result = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
    });

    const token = result.token || result.data?.token;

    if (!token) {
        throw new Error("Login token not received");
    }

    saveToken(token);
    alert("Login successful!");
    window.location.href = "index.html";
}
