function randomAmount(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function Character(name, level, hp, ability, imageUrl) {
    this.name = name;
    this.level = Number(level) || 1;
    this.hp = hp === "" ? 100 : Number(hp);
    this.ability = ability;
    this.imageUrl = imageUrl;

    this.fight = (opp) => {
        const damage = randomAmount(10, 20);
        opp.hp = Math.max(0, opp.hp - damage);

        return damage;
    };

    this.useAbility = (opp) => {
        let damage;
        switch (this.ability) {
            case "Power Strike":
                damage = randomAmount(30, 50);
                break;
            case "Quick Shot":
                damage = randomAmount(15, 25);
                break;
            case "Mega Heal": {
                const previousHP = this.hp;
                this.hp = Math.min(100, this.hp + randomAmount(30, 45));

                return this.hp - previousHP;
            }
            case "Arcane Burst":
                damage = randomAmount(10, 50);
                break;
            default:
                return this.fight(opp);
        }

        opp.hp = Math.max(0, opp.hp - damage);

        return damage;
    };

    this.heal = () => {
        const previousHP = this.hp;
        this.hp = Math.min(100, this.hp + randomAmount(10, 20));

        return this.hp - previousHP;
    };

    this.run = () => Math.random() < 0.6;
}
