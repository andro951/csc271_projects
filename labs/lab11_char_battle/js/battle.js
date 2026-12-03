let playerChar = null;
let oppChar = null;
let isPlayerTurn = true;

startBattleBtn.form.addEventListener('submit', (event) => {
    event.preventDefault();

    playerChar = new Character(c1Name.value.trim() || "Player", c1Level.value, c1HP.value, c1Ability.value, c1Img.value);
    oppChar = new Character(c2Name.value.trim() || "Opponent", c2Level.value, c2HP.value, c2Ability.value, c2Img.value);

    builderSection.classList.add('hidden');
    header.children[0].textContent = "Battle";
    header.children[1].textContent = "Use the buttons to control your character.";
    battleSection.classList.remove('hidden');

    playerNameEl.textContent = playerChar.name;
    playerLevelEl.textContent = playerChar.level;
    playerImg.src = playerChar.imageUrl;
    playerImg.alt = playerChar.name;

    oppNameEl.textContent = oppChar.name;
    oppLevelEl.textContent = oppChar.level;
    oppImg.src = oppChar.imageUrl;
    oppImg.alt = oppChar.name;

    updatePlayerHP();
    updateOppHP();
    messageBox.textContent = `Battle start! ${playerChar.name} vs ${oppChar.name}. ${playerChar.name} goes first.`;
    enableButtons(true);
});

function enableButtons(enable) {
    fightBtn.disabled = !enable;
    abilityBtn.disabled = !enable;
    healBtn.disabled = !enable;
    runBtn.disabled = !enable;
}

enableButtons(false);

function updatePlayerHP() {
    const pct = Math.max(0, Math.min(100, playerChar.hp));
    playerHPBar.style.width = `${pct}%`;
}

function updateOppHP() {
    const pct = Math.max(0, Math.min(100, oppChar.hp));
    oppHPBar.style.width = `${pct}%`;
}

function endTurnIfGameOver() {
    if (playerChar.hp > 0 && oppChar.hp > 0)
        return false;

    const winner = playerChar.hp <= 0 ? oppChar : playerChar;
    messageBox.textContent = `Game Over — ${winner.name} wins!`;
    isPlayerTurn = false;
    enableButtons(false);

    return true;
}

function startEnemyTurn() {
    isPlayerTurn = false;
    enableButtons(false);
    setTimeout(enemyAction, 1500);
}

function getAbilityMessage(character, amount) {
    if (character.ability === "Mega Heal")
        return `${character.name} used ${character.ability} and healed ${amount} HP!`;

    return `${character.name} used ${character.ability} and dealt ${amount} damage!`;
}

fightBtn.addEventListener('click', () => {
    if (!isPlayerTurn)
        return;

    const damage = playerChar.fight(oppChar);
    messageBox.textContent = `${playerChar.name} attacks and deals ${damage} damage!`;
    updateOppHP();

    if (!endTurnIfGameOver())
        startEnemyTurn();
});

abilityBtn.addEventListener('click', () => {
    if (!isPlayerTurn)
        return;

    const amount = playerChar.useAbility(oppChar);
    messageBox.textContent = getAbilityMessage(playerChar, amount);
    updatePlayerHP();
    updateOppHP();

    if (!endTurnIfGameOver())
        startEnemyTurn();
});

healBtn.addEventListener('click', () => {
    if (!isPlayerTurn)
        return;

    const healed = playerChar.heal();
    messageBox.textContent = `${playerChar.name} heals ${healed} HP!`;
    updatePlayerHP();
    startEnemyTurn();
});

runBtn.addEventListener('click', () => {
    if (!isPlayerTurn)
        return;

    if (playerChar.run()) {
        messageBox.textContent = `${playerChar.name} successfully ran away. Battle ended.`;
        isPlayerTurn = false;
        enableButtons(false);

        return;
    }

    messageBox.textContent = `${playerChar.name} failed to run!`;
    startEnemyTurn();
});

function enemyAction() {
    const hpRatio = oppChar.hp / 100;
    const roll = Math.random();

    if (hpRatio < 0.35 && roll < 0.55) {
        const healed = oppChar.heal();
        messageBox.textContent = `${oppChar.name} healed ${healed} HP!`;
    }
    else if (roll < 0.5) {
        const amount = oppChar.useAbility(playerChar);
        messageBox.textContent = getAbilityMessage(oppChar, amount);
    }
    else {
        const damage = oppChar.fight(playerChar);
        messageBox.textContent = `${oppChar.name} attacks and deals ${damage} damage!`;
    }

    updatePlayerHP();
    updateOppHP();

    if (endTurnIfGameOver())
        return;

    isPlayerTurn = true;
    enableButtons(true);
}
