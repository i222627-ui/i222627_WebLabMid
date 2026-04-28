const API_BASE = window.location.protocol === "file:" ? "http://localhost:5000" : "";
const tasks = [];
const volunteers = [];
let stats = {
  totalActive: 0,
  totalCritical: 0,
  totalVolunteers: 0,
  completedToday: 0
};
let activePriority = "all";
let searchTerm = "";
let currentModal = null;

function setMessage(message, isError = false) {
  const $message = $("#apiMessage");
  if (!message) {
    $message.addClass("hidden").removeClass("error").text("");
    return;
  }

  $message.removeClass("hidden").toggleClass("error", isError).text(message);
}

function updateStats() {
  $("#activeCount").text(stats.totalActive);
  $("#criticalCount").text(stats.totalCritical);
  $("#volunteerCount").text(stats.totalVolunteers);
  $("#completedCount").text(stats.completedToday);
}

function apiRequest(options) {
  return $.ajax({
    ...options,
    url: `${API_BASE}${options.url}`
  });
}

function normalizeVolunteer(volunteer) {
  return {
    id: volunteer._id,
    name: volunteer.name,
    email: volunteer.email,
    skills: volunteer.skills || [],
    availability: volunteer.availability || "available"
  };
}

function normalizeTask(task) {
  return {
    id: task._id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    minVolunteers: task.minVolunteers || 1,
    requiredSkills: task.requiredSkills || [],
    assignedVolunteers: (task.assignedVolunteers || []).map((volunteer) =>
      typeof volunteer === "string" ? volunteer : volunteer._id
    ),
    createdAt: task.createdAt
  };
}

async function loadDashboardData() {
  try {
    const [taskData, volunteerData, statsData] = await Promise.all([
      apiRequest({ url: "/api/tasks", method: "GET" }),
      apiRequest({ url: "/api/volunteers", method: "GET" }),
      apiRequest({ url: "/api/stats", method: "GET" })
    ]);

    tasks.splice(0, tasks.length, ...taskData.map(normalizeTask));
    volunteers.splice(0, volunteers.length, ...volunteerData.map(normalizeVolunteer));
    stats = statsData;
    renderVolunteers();
    renderTasks();
    setMessage("");
  } catch (error) {
    setMessage("Could not connect to backend. Start the Node server and MongoDB first.", true);
  }
}

function renderVolunteers() {
  const $list = $("#volunteerList");
  $list.empty();

  volunteers.forEach((volunteer) => {
    $list.append(`
      <article class="volunteer-item">
        <strong>${volunteer.name}</strong>
        <p>${volunteer.email}</p>
        <p>${volunteer.skills.join(", ") || "No skills listed"}</p>
        <span class="availability ${volunteer.availability}">${volunteer.availability.replace("_", " ")}</span>
      </article>
    `);
  });
}

function createAssignDropdown(task) {
  const availableVolunteers = volunteers.filter(
    (volunteer) => volunteer.availability === "available" && !task.assignedVolunteers.includes(volunteer.id)
  );

  if (!availableVolunteers.length) {
    return `<div class="assign-dropdown"><div class="assign-option">No available volunteers</div></div>`;
  }

  return `
    <div class="assign-dropdown">
      ${availableVolunteers
        .map(
          (volunteer) => `
            <button class="assign-option" data-task-id="${task.id}" data-volunteer-id="${volunteer.id}">
              ${volunteer.name} - ${volunteer.skills.join(", ")}
            </button>
          `
        )
        .join("")}
    </div>
  `;
}

function getTaskById(taskId) {
  return tasks.find((task) => task.id === taskId);
}

function getVolunteerById(volunteerId) {
  return volunteers.find((volunteer) => volunteer.id === volunteerId);
}

function buildTaskCard(task) {
  const assignedCount = task.assignedVolunteers.length;
  const isCompleted = task.status === "completed";

  return $(`
    <article class="task-card ${task.priority}" data-id="${task.id}" data-priority="${task.priority}" data-title="${task.title.toLowerCase()}">
      <div class="task-card-top">
        <div>
          <span class="priority-badge priority-${task.priority}">${task.priority}</span>
          <h3>${task.title}</h3>
        </div>
        <button class="icon-btn delete-task" data-id="${task.id}" aria-label="Delete task">x</button>
      </div>
      <p>${task.description}</p>
      <div class="card-meta">
        <small>Min volunteers: ${task.minVolunteers}</small>
        <small>Skills: ${task.requiredSkills.join(", ") || "N/A"}</small>
      </div>
      <div class="task-card-bottom">
        <button class="status-badge" data-id="${task.id}" data-status="${task.status}">${task.status}</button>
        <span>Assigned: <strong class="assigned-count">${assignedCount}</strong></span>
      </div>
      <div class="assign-wrap">
        <button class="assign-btn secondary-btn" data-id="${task.id}" ${isCompleted ? "disabled" : ""}>+ Assign</button>
      </div>
    </article>
  `);
}

function renderTasks() {
  const $grid = $("#taskGrid");
  $grid.empty();

  tasks.forEach((task) => {
    $grid.append(buildTaskCard(task));
  });

  applyFilters();
  updateStats();
}

function applyFilters() {
  $(".task-card").each(function applyCardFilter() {
    const $card = $(this);
    const priorityMatch = activePriority === "all" || $card.data("priority") === activePriority;
    const titleMatch = String($card.data("title")).includes(searchTerm.toLowerCase());
    $card.toggle(priorityMatch && titleMatch);
  });
}

function cycleStatus(currentStatus) {
  if (currentStatus === "pending") return "active";
  if (currentStatus === "active") return "completed";
  return "pending";
}

function openModal(selector) {
  currentModal = $(selector);
  currentModal.removeClass("hidden").attr("aria-hidden", "false");
  trapFocus(currentModal);
}

function closeModal(selector) {
  const $modal = $(selector);
  $modal.addClass("hidden").attr("aria-hidden", "true");
  releaseFocus();
  currentModal = null;
}

let handleFocusTrap = null;

function trapFocus($modal) {
  const focusable = $modal.find('button, input, select, textarea, [tabindex]:not([tabindex="-1"])').filter(":visible");
  const first = focusable.first();
  const last = focusable.last();

  first.trigger("focus");

  handleFocusTrap = function onTab(event) {
    if (event.key !== "Tab") return;
    if (event.shiftKey && document.activeElement === first[0]) {
      event.preventDefault();
      last.trigger("focus");
    } else if (!event.shiftKey && document.activeElement === last[0]) {
      event.preventDefault();
      first.trigger("focus");
    }
  };

  $(document).on("keydown.modalTrap", handleFocusTrap);
}

function releaseFocus() {
  $(document).off("keydown.modalTrap");
  handleFocusTrap = null;
}

function resetTaskForm() {
  $("#taskForm")[0].reset();
  $("#taskPriority").val("medium");
  $("#minVolunteers").val(1);
  $("#descriptionCounter").text("200 / 200");
  $("#titleError, #descriptionError").text("");
}

function resetVolunteerForm() {
  $("#volunteerForm")[0].reset();
  $("#emailError").text("");
}

function validateTaskForm() {
  const title = $("#taskTitle").val().trim();
  const description = $("#taskDescription").val().trim();
  let valid = true;

  if (title.length < 5) {
    $("#titleError").text("Title must be at least 5 characters");
    valid = false;
  }

  if (!description) {
    $("#descriptionError").text("Description is required");
    valid = false;
  } else if (description.length > 200) {
    $("#descriptionError").text("Description must not exceed 200 characters");
    valid = false;
  }

  return valid;
}

function validateVolunteerForm() {
  const name = $("#volunteerName").val().trim();
  const email = $("#volunteerEmail").val().trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  let valid = true;

  if (!name) {
    valid = false;
  }

  if (!emailRegex.test(email)) {
    $("#emailError").text("Enter a valid email address");
    valid = false;
  }

  const alreadyExists = volunteers.some((volunteer) => volunteer.email.toLowerCase() === email.toLowerCase());
  if (alreadyExists) {
    $("#emailError").text("Email already registered");
    valid = false;
  }

  return valid;
}

$(document).ready(function onReady() {
  loadDashboardData();

  $("#openTaskModal").on("click", () => openModal("#taskModal"));
  $("#openVolunteerModal").on("click", () => openModal("#volunteerModal"));

  $(document).on("click", ".close-modal", function closeCurrentModal() {
    closeModal($(this).data("close"));
  });

  $(".modal-overlay").on("click", function overlayClose(event) {
    if ($(event.target).is(".modal-overlay")) {
      closeModal(`#${$(this).attr("id")}`);
    }
  });

  $("#priorityFilters").on("click", ".pill", function setFilter() {
    $(".pill").removeClass("active");
    $(this).addClass("active");
    activePriority = $(this).data("priority");
    applyFilters();
  });

  $("#searchInput").on("input", function searchTasks() {
    searchTerm = $(this).val().trim();
    applyFilters();
  });

  $("#taskTitle").on("input", function clearTitleError() {
    $("#titleError").text("");
  });

  $("#taskDescription").on("input", function updateDescriptionInfo() {
    let value = $(this).val();
    if (value.length > 200) {
      value = value.slice(0, 200);
      $(this).val(value);
    }
    const remaining = 200 - value.length;
    $("#descriptionCounter").text(`${remaining} / 200`);
    $("#descriptionError").text("");
  });

  $("#volunteerEmail").on("input", function clearEmailError() {
    $("#emailError").text("");
  });

  $("#taskForm").on("submit", async function createTask(event) {
    event.preventDefault();

    if (!validateTaskForm()) return;

    try {
      await apiRequest({
        url: "/api/tasks",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({
          title: $("#taskTitle").val().trim(),
          description: $("#taskDescription").val().trim(),
          priority: $("#taskPriority").val(),
          minVolunteers: Number($("#minVolunteers").val()) || 1,
          requiredSkills: $('input[name="skills"]:checked')
            .map(function mapSkills() {
              return $(this).val();
            })
            .get()
        })
      });

      await loadDashboardData();
      closeModal("#taskModal");
      resetTaskForm();
    } catch (error) {
      setMessage(error.responseJSON?.error || "Failed to create task", true);
    }
  });

  $("#volunteerForm").on("submit", async function registerVolunteer(event) {
    event.preventDefault();

    if (!validateVolunteerForm()) {
      return;
    }

    try {
      await apiRequest({
        url: "/api/volunteers",
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({
          name: $("#volunteerName").val().trim(),
          email: $("#volunteerEmail").val().trim().toLowerCase(),
          skills: $('input[name="volSkills"]:checked')
            .map(function mapVolunteerSkills() {
              return $(this).val();
            })
            .get()
        })
      });

      await loadDashboardData();
      closeModal("#volunteerModal");
      resetVolunteerForm();
    } catch (error) {
      $("#emailError").text(error.responseJSON?.error || "Failed to register volunteer");
    }
  });

  $(document).on("click", ".status-badge", async function updateTaskStatus() {
    const taskId = String($(this).data("id"));
    const task = getTaskById(taskId);
    if (!task) return;

    try {
      await apiRequest({
        url: `/api/tasks/${taskId}/status`,
        method: "PATCH"
      });
      await loadDashboardData();
    } catch (error) {
      setMessage(error.responseJSON?.error || "Failed to update task status", true);
    }
  });

  $(document).on("click", ".assign-btn", function toggleAssignDropdown(event) {
    event.stopPropagation();
    const $wrap = $(this).closest(".assign-wrap");
    const alreadyOpen = $wrap.find(".assign-dropdown").length > 0;
    $(".assign-dropdown").remove();
    if (alreadyOpen) return;

    const taskId = String($(this).data("id"));
    const task = getTaskById(taskId);
    if (!task || task.status === "completed") return;

    $wrap.append(createAssignDropdown(task));
  });

  $(document).on("click", ".assign-option", async function assignVolunteer() {
    const taskId = String($(this).data("task-id"));
    const volunteerId = String($(this).data("volunteer-id"));
    const task = getTaskById(taskId);
    const volunteer = getVolunteerById(volunteerId);

    if (!task || !volunteer || volunteer.availability !== "available") return;
    if (task.assignedVolunteers.includes(volunteerId)) return;

    try {
      await apiRequest({
        url: `/api/tasks/${taskId}/assign`,
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify({ volunteerId })
      });

      $(".assign-dropdown").remove();
      await loadDashboardData();
    } catch (error) {
      setMessage(error.responseJSON?.error || "Failed to assign volunteer", true);
    }
  });

  $(document).on("click", function closeDropdownOnOutsideClick(event) {
    if (!$(event.target).closest(".assign-wrap").length) {
      $(".assign-dropdown").remove();
    }
  });

  $(document).on("click", ".delete-task", async function deleteTaskCard() {
    const taskId = String($(this).data("id"));
    const index = tasks.findIndex((task) => task.id === taskId);
    if (index === -1) return;

    const $card = $(this).closest(".task-card");
    $card.css("max-height", `${$card.outerHeight()}px`);

    try {
      await apiRequest({
        url: `/api/tasks/${taskId}`,
        method: "DELETE"
      });

      setTimeout(() => {
        $card.addClass("deleting");
      }, 10);

      setTimeout(async () => {
        $card.remove();
        await loadDashboardData();
      }, 320);
    } catch (error) {
      setMessage(error.responseJSON?.error || "Failed to delete task", true);
    }
  });
});
